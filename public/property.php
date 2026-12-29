<?php
$id = preg_replace('/[^0-9]/', '', $_GET['id'] ?? '');
$title = "Aira Properties - Real Estate Marketplace";
$desc = "Discover, buy, and lease verified properties, villas, apartments, and plots across India on Aira Properties.";
$image = "https://airaproperties.in/kerala_house_banner.jpg";
$imageType = "image/jpeg";

function formatIndianPrice($price) {
    $num = floatval($price);
    if ($num <= 0) return "";
    if ($num >= 10000000) {
        $cr = rtrim(rtrim(number_format($num / 10000000, 2, '.', ''), '0'), '.');
        return "₹" . $cr . " Cr";
    }
    if ($num >= 100000) {
        $lac = rtrim(rtrim(number_format($num / 100000, 2, '.', ''), '0'), '.');
        return "₹" . $lac . " L";
    }
    return "₹" . number_format(round($num));
}

function buildCleanLocation($data) {
    $rawAddress = trim((string)($data['address'] ?? ''));
    $isMasked = preg_match('/exact location hidden|log in to view|login to view|hidden/i', $rawAddress);
    $cleanAddress = $isMasked ? '' : $rawAddress;
    $district = trim((string)($data['district'] ?? ''));
    $state = trim((string)($data['state'] ?? ''));

    $parts = [];
    foreach ([$cleanAddress, $district, $state] as $part) {
        if ($part === '') continue;
        $lower = strtolower($part);
        $duplicate = false;
        foreach ($parts as $existing) {
            if (strtolower($existing) === $lower || strpos(strtolower($existing), $lower) !== false) {
                $duplicate = true;
                break;
            }
        }
        if (!$duplicate) {
            $parts[] = $part;
        }
    }
    return count($parts) > 0 ? implode(', ', $parts) : 'Kerala';
}

if ($id) {
    $apiUrl = "https://api.airaproperties.in/api/properties/" . $id;
    $ch = curl_init();
    curl_setopt($ch, CURLOPT_URL, $apiUrl);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_FOLLOWLOCATION, true);
    curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
    curl_setopt($ch, CURLOPT_TIMEOUT, 5);
    $response = curl_exec($ch);
    curl_close($ch);

    if ($response) {
        $data = json_decode($response, true);
        if ($data && !isset($data['error'])) {
            $pType = trim((string)($data['propertyType'] ?? $data['property_type'] ?? 'Property'));
            $pPurpose = trim((string)($data['purpose'] ?? 'For Sale'));
            $pLocation = buildCleanLocation($data);
            $shortLocation = trim((string)($data['district'] ?? $data['state'] ?? $pLocation));
            if ($shortLocation === '') $shortLocation = 'Kerala';
            $priceStr = formatIndianPrice($data['price'] ?? 0);

            // Title shows Property Type, Location, and Price clearly on WhatsApp & social apps
            $title = $pType . " in " . $shortLocation . ($priceStr !== "" ? " • " . $priceStr : "") . " | Aira Properties";

            $descParts = [
                $pType . " (" . $pPurpose . ")",
                "Location: " . $pLocation,
            ];
            if ($priceStr !== "") {
                $descParts[] = "Price: " . $priceStr;
            }
            $propTitle = trim((string)($data['title'] ?? ''));
            if ($propTitle !== "" && strtolower($propTitle) !== strtolower($pType . " in " . $shortLocation)) {
                $descParts[] = $propTitle;
            }
            $desc = implode(" • ", $descParts) . " | Aira Properties";

            // Use the first attached property image converted to WhatsApp-compatible 1200x630 JPEG
            if (isset($data['images']) && is_array($data['images']) && count($data['images']) > 0) {
                $firstImg = (string)$data['images'][0];
                $vTag = preg_replace('/[^a-zA-Z0-9._-]/', '', pathinfo(parse_url($firstImg, PHP_URL_PATH) ?: $firstImg, PATHINFO_FILENAME));
                $vTag = substr($vTag, 0, 24) ?: '1';
                $image = "https://api.airaproperties.in/api/share/property/" . $id . "/image.jpg?v=" . rawurlencode($vTag);
                $imageType = "image/jpeg";
            }
        }
    }
}

$html = file_get_contents(__DIR__ . '/index.html');

// Strip ALL static title, description, canonical, OpenGraph, and Twitter tags so they never
// overwrite the dynamic property meta tags below (WhatsApp/Facebook read the last tag when duplicated).
$html = preg_replace('/<title[^>]*>.*?<\/title>/is', '', $html);
$html = preg_replace('/<meta\s+[^>]*name=["\']description["\'][^>]*\/?>/i', '', $html);
$html = preg_replace('/<meta\s+[^>]*property=["\']og:[^"\']*["\'][^>]*\/?>/i', '', $html);
$html = preg_replace('/<meta\s+[^>]*name=["\']twitter:[^"\']*["\'][^>]*\/?>/i', '', $html);
$html = preg_replace('/<link\s+[^>]*rel=["\']canonical["\'][^>]*\/?>/i', '', $html);

$canonical = "https://airaproperties.in/property/" . htmlspecialchars($id, ENT_QUOTES, 'UTF-8');
$safeTitle = htmlspecialchars($title, ENT_QUOTES, 'UTF-8');
$safeDesc = htmlspecialchars($desc, ENT_QUOTES, 'UTF-8');
$safeImage = htmlspecialchars($image, ENT_QUOTES, 'UTF-8');

$metaTags = '
    <title>' . $safeTitle . '</title>
    <meta name="description" content="' . $safeDesc . '" />
    <link rel="canonical" href="' . $canonical . '" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Aira Properties" />
    <meta property="og:url" content="' . $canonical . '" />
    <meta property="og:title" content="' . $safeTitle . '" />
    <meta property="og:description" content="' . $safeDesc . '" />
    <meta property="og:image" content="' . $safeImage . '" />
    <meta property="og:image:secure_url" content="' . $safeImage . '" />
    <meta property="og:image:type" content="' . $imageType . '" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="' . $safeTitle . '" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:url" content="' . $canonical . '" />
    <meta name="twitter:title" content="' . $safeTitle . '" />
    <meta name="twitter:description" content="' . $safeDesc . '" />
    <meta name="twitter:image" content="' . $safeImage . '" />
';

if (preg_match('/<head[^>]*>/i', $html)) {
    $html = preg_replace('/<head([^>]*)>/i', '<head$1>' . $metaTags, $html, 1);
} else {
    $html = $metaTags . $html;
}

header("Content-Type: text/html; charset=utf-8");
header("Cache-Control: no-cache, no-store, must-revalidate");
echo $html;
?>
