import { useRef, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Menu, Plus, UploadCloud, X, Check, Camera, Crop, ChevronLeft } from "lucide-react";
import { useAddProperty } from "@/lib/AddPropertyContext";
import BottomNav from "@/components/BottomNav";
import StepProgress from "@/components/StepProgress";
import { api, mediaUrl } from "@/lib/api";

export default function MediaStep2() {
  const navigate = useNavigate();
  const { form, update, editingId } = useAddProperty();
  
  const photoInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const [whatsappLink, setWhatsappLink] = useState("https://wa.me/917012021221");

  useEffect(() => {
    api.fetchSetting("admin_contact_number")
      .then((data) => {
        if (data && data.value) {
          const cleanNum = data.value.replace(/\D/g, "");
          setWhatsappLink(`https://wa.me/${cleanNum.startsWith("91") ? cleanNum : `91${cleanNum}`}`);
        }
      })
      .catch((err) => console.error("Error loading admin contact number:", err));
  }, []);

  // Fetch user uploaded images/videos when editing a property
  useEffect(() => {
    if (editingId && (!form.existingImages || form.existingImages.length === 0)) {
      api.fetchProperty(editingId).then((full) => {
        if (full && Array.isArray(full.images) && full.images.length > 0) {
          update({
            existingImages: full.images,
            ...(!form.existingVideo && full.videos && full.videos.length > 0 ? { existingVideo: full.videos[0] } : {})
          });
        }
      }).catch((err) => console.error("Error loading property media for editing:", err));
    }
  }, [editingId, form.existingImages, form.existingVideo, update]);

  // Cropper states
  const [selectedImageForCrop, setSelectedImageForCrop] = useState<File | null>(null);
  const [cropQueue, setCropQueue] = useState<File[]>([]);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [showSourceSelector, setShowSourceSelector] = useState(false);
  const [attemptedNext, setAttemptedNext] = useState(false);

  function handlePhotosSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    const imageFiles = files.filter(f => f.type.startsWith("image/"));
    const videoFiles = files.filter(f => f.type.startsWith("video/"));
    
    if (videoFiles.length > 0) {
      const selectedVideo = videoFiles[0];
      if (selectedVideo.size > 100 * 1024 * 1024) {
        alert("Video file size must be less than 100MB.");
      } else {
        update({ video: selectedVideo });
      }
    }
    
    if (imageFiles.length > 0) {
      const [first, ...rest] = imageFiles;
      setSelectedImageForCrop(first);
      setCropQueue(rest);
      setZoom(1);
      setPan({ x: 0, y: 0 });
    }
    e.target.value = "";
  }

  function saveCroppedImage() {
    if (!selectedImageForCrop) return;

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = 800;
    canvas.height = 600;

    const img = new Image();
    img.src = URL.createObjectURL(selectedImageForCrop);
    img.onload = () => {
      const containerWidth = 320;
      const containerHeight = 240;
      const scaleFactor = canvas.width / containerWidth;

      // Draw background
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.scale(zoom, zoom);
      ctx.translate((pan.x * scaleFactor) / zoom, (pan.y * scaleFactor) / zoom);

      const imgRatio = img.width / img.height;
      const targetRatio = canvas.width / canvas.height;
      let drawWidth = canvas.width;
      let drawHeight = canvas.height;
      if (imgRatio > targetRatio) {
        drawHeight = canvas.width / imgRatio;
      } else {
        drawWidth = canvas.height * imgRatio;
      }

      ctx.drawImage(img, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);

      canvas.toBlob((blob) => {
        if (blob) {
          const croppedFile = new File([blob], selectedImageForCrop.name, { type: "image/jpeg" });
          update((prev) => ({ images: [...prev.images, croppedFile].slice(0, 12) }));
          
          // Process next image in queue
          if (cropQueue.length > 0) {
            const [next, ...rest] = cropQueue;
            setSelectedImageForCrop(next);
            setCropQueue(rest);
            setZoom(1);
            setPan({ x: 0, y: 0 });
          } else {
            setSelectedImageForCrop(null);
          }
        }
      }, "image/jpeg", 0.85);
    };
  }

  function cancelCrop() {
    if (cropQueue.length > 0) {
      const [next, ...rest] = cropQueue;
      setSelectedImageForCrop(next);
      setCropQueue(rest);
      setZoom(1);
      setPan({ x: 0, y: 0 });
    } else {
      setSelectedImageForCrop(null);
    }
  }

  function removePhoto(index: number) {
    update({ images: form.images.filter((_, i) => i !== index) });
  }

  function removeExistingPhoto(index: number) {
    const urlToRemove = form.existingImages?.[index];
    if (urlToRemove) {
      update((prev) => ({
        existingImages: (prev.existingImages || []).filter((_, i) => i !== index),
        deletedMediaUrls: [...(prev.deletedMediaUrls || []), urlToRemove],
      }));
    }
  }

  function handleVideoSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 100 * 1024 * 1024) {
        alert("Video file size must be less than 100MB.");
        return;
      }
      update({ video: file });
    }
    e.target.value = "";
  }

  function removeVideo() {
    update({ video: null });
  }

  function removeExistingVideo() {
    if (form.existingVideo) {
      const vidToRemove = form.existingVideo;
      update((prev) => ({
        existingVideo: null,
        deletedMediaUrls: [...(prev.deletedMediaUrls || []), vidToRemove],
      }));
    }
  }

  const totalImagesCount = (form.existingImages?.length || 0) + form.images.length;
  const canContinue = totalImagesCount > 0;

  return (
    <div className="min-h-screen flex flex-col bg-white pb-24 text-left font-display select-none overflow-x-hidden relative">
      {/* Top Blue Progress Bar Line (100% completed) */}
      <div className="w-full h-1 bg-slate-100 flex shrink-0">
        <div className="h-full bg-[#59AD63] w-[100%] transition-all duration-300" />
      </div>

      {/* Header Row */}
      <div className="flex justify-between items-center px-6 pt-5 pb-2 shrink-0 min-[1000px]:hidden">
        <button 
          type="button"
          onClick={() => navigate("/add-property/more-info")}
          className="text-charcoal p-1.5 -ml-1.5 hover:bg-charcoal/5 rounded-full transition-all duration-200 cursor-pointer active:scale-95"
          aria-label="Back"
        >
          <ChevronLeft size={22} className="text-[#091F40]" />
        </button>
        
        <div className="flex flex-col items-center">
          <span className="font-bold text-sm text-[#091F40]">Property Media</span>
          <span className="text-[9px] font-bold text-slate/50 tracking-wider uppercase leading-none mt-0.5">
            Step 3 of 3
          </span>
        </div>

        <a 
          href={whatsappLink} 
          target="_blank" 
          rel="noreferrer" 
          className="flex items-center gap-2 text-[12px] font-bold text-[#59AD63] hover:underline cursor-pointer"
        >
          <span>Need Help?</span>
          <img src="/images/whatsapp.svg" alt="WhatsApp" className="w-[35px] h-[35px] object-contain shrink-0" />
        </a>
      </div>

      <div className="px-6 flex flex-col gap-6 mt-3 flex-1">
        {/* Desktop Back link */}
        <button
          type="button"
          onClick={() => navigate("/add-property/more-info")}
          className="hidden min-[1000px]:inline-flex items-center gap-1 text-xs font-semibold text-[#1877F2] hover:underline -mb-2 self-start cursor-pointer"
        >
          <ChevronLeft size={16} />
          <span>Back to previous step</span>
        </button>

        {/* Title */}
        <h1 className="font-display font-extrabold text-[18px] text-[#091F40] leading-none">
          Upload Photos & Videos
        </h1>

        {/* Section 1: Photos */}
        <div className="flex flex-col gap-2.5">
          <div className="flex justify-between items-center px-0.5">
            <label className="text-sm font-bold text-[#091F40]">
              Property Photos
            </label>
            {attemptedNext && totalImagesCount === 0 && (
              <span className="text-[11px] text-rose-500 font-bold">Required</span>
            )}
          </div>
          <p className="text-[11px] text-slate/50 leading-none px-0.5 -mt-1">
            {editingId ? "Manage your uploaded photos or add new ones (up to 12)." : "Upload up to 12 property photos."}
          </p>

          <input
            ref={photoInputRef}
            type="file"
            accept="image/*,video/*"
            multiple
            className="hidden"
            onChange={handlePhotosSelected}
          />

          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handlePhotosSelected}
          />

          <div className="grid grid-cols-4 gap-2.5 mt-1">
            {/* Existing uploaded photos */}
            {form.existingImages?.map((url, i) => (
              <div
                key={`existing-${i}`}
                className="relative aspect-square rounded-[8px] bg-slate-100 border border-charcoal/8 overflow-hidden shadow-sm transition-all group"
              >
                <img
                  src={mediaUrl(url)}
                  alt={`Uploaded photo ${i + 1}`}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => removeExistingPhoto(i)}
                  className="absolute top-1 right-1 bg-black/60 hover:bg-black/80 rounded-full p-0.5 transition-colors cursor-pointer"
                  aria-label="Remove photo"
                  title="Remove uploaded photo"
                >
                  <X size={10} className="text-white" />
                </button>
                <span className="absolute bottom-1 left-1 bg-black/60 text-[8px] text-white font-bold px-1 py-0.5 rounded leading-none">
                  Uploaded
                </span>
              </div>
            ))}

            {/* Newly added photos */}
            {form.images.map((file, i) => (
              <div
                key={`new-${i}`}
                className="relative aspect-square rounded-[8px] bg-slate-100 border border-[#59AD63]/30 overflow-hidden shadow-sm transition-all"
              >
                <img
                  src={URL.createObjectURL(file)}
                  alt={`New property photo ${i + 1}`}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => removePhoto(i)}
                  className="absolute top-1 right-1 bg-black/60 hover:bg-black/80 rounded-full p-0.5 transition-colors cursor-pointer"
                  aria-label="Remove photo"
                >
                  <X size={10} className="text-white" />
                </button>
                <span className="absolute bottom-1 left-1 bg-[#59AD63] text-[8px] text-white font-bold px-1 py-0.5 rounded leading-none">
                  New
                </span>
              </div>
            ))}
            
            {totalImagesCount < 12 && (
              <button
                type="button"
                onClick={() => setShowSourceSelector(true)}
                className={`aspect-square rounded-[8px] border border-dashed flex flex-col items-center justify-center gap-1 transition-all shadow-sm cursor-pointer ${
                  attemptedNext && totalImagesCount === 0
                    ? "border-rose-500 text-rose-500 bg-rose-50/5 shadow-rose-100"
                    : "border-[#59AD63]/30 text-slate hover:border-[#59AD63] hover:text-[#59AD63] bg-white"
                }`}
              >
                <Plus size={16} className={attemptedNext && totalImagesCount === 0 ? "text-rose-500" : "text-slate/40"} />
                <span className="text-[9px] font-bold uppercase tracking-wider">
                  {totalImagesCount === 0 ? "Add" : "More"}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Section 2: Walkthrough Video */}
        <div className="flex flex-col gap-2.5 border-t border-slate-100 pt-4 mt-2">
          <label className="text-sm font-bold text-[#091F40] px-0.5">
            Walkthrough Video (Optional)
          </label>

          <input
            ref={videoInputRef}
            type="file"
            accept="video/*"
            className="hidden"
            onChange={handleVideoSelected}
          />

          {form.video ? (
            <div className="flex items-center justify-between bg-emerald-50 rounded-[8px] border border-emerald-100 px-4 py-3 shadow-sm mt-1">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <div className="bg-emerald-100 rounded-full p-0.5">
                  <Check size={12} className="text-[#25D366]" />
                </div>
                <span className="text-xs font-semibold text-emerald-800 truncate">
                  {form.video.name}
                </span>
              </div>
              <button 
                type="button" 
                onClick={removeVideo}
                className="text-slate hover:text-rose-500 transition-colors p-1 cursor-pointer"
                aria-label="Remove video"
              >
                <X size={14} />
              </button>
            </div>
          ) : form.existingVideo ? (
            <div className="flex items-center justify-between bg-emerald-50 rounded-[8px] border border-emerald-100 px-4 py-3 shadow-sm mt-1">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <div className="bg-emerald-100 rounded-full p-0.5">
                  <Check size={12} className="text-[#25D366]" />
                </div>
                <span className="text-xs font-semibold text-emerald-800 truncate">
                  Uploaded Video: {form.existingVideo.split("/").pop()}
                </span>
              </div>
              <button 
                type="button" 
                onClick={removeExistingVideo}
                className="text-slate hover:text-rose-500 transition-colors p-1 cursor-pointer"
                aria-label="Remove existing video"
                title="Remove uploaded video"
              >
                <X size={14} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => videoInputRef.current?.click()}
              className="w-full rounded-[8px] border border-dashed border-[#59AD63]/30 bg-white py-4 flex items-center justify-center gap-2.5 hover:border-[#59AD63] hover:bg-[#F0F8FF] transition-all shadow-sm cursor-pointer mt-1"
            >
              <UploadCloud size={18} className="text-slate/50" />
              <div className="text-left">
                <span className="text-[11.5px] font-bold text-charcoal block">Upload Walkthrough Video</span>
                <span className="text-[9px] text-slate/40 block">MP4 format (Max 100MB)</span>
              </div>
            </button>
          )}
        </div>

        {/* Section 3: YouTube Link */}
        <div className="flex flex-col gap-2.5 border-t border-slate-100 pt-4 mt-2">
          <label className="text-sm font-bold text-[#091F40] px-0.5">
            YouTube Video Link (Optional)
          </label>
          <input
            type="url"
            value={form.youtubeUrl}
            onChange={(e) => update({ youtubeUrl: e.target.value })}
            placeholder="e.g. https://www.youtube.com/watch?v=..."
            className="w-full h-[50px] rounded-[8px] bg-white border border-[#59AD63]/30 px-4 text-[13.5px] font-semibold text-charcoal placeholder:text-slate/30 focus:border-[#59AD63] focus:ring-1 focus:ring-[#59AD63]/30 outline-none transition-all mt-1"
          />
        </div>

        {/* Post & Review Action Button */}
        <div className="mt-6 pb-6">
          <button
            onClick={() => {
              setAttemptedNext(true);
              if (canContinue) {
                navigate("/add-property/map-picker");
              } else {
                setTimeout(() => {
                  const firstError = document.querySelector(".border-rose-500");
                  if (firstError) {
                    firstError.scrollIntoView({ behavior: "smooth", block: "center" });
                  }
                }, 100);
              }
            }}
            className="w-full py-4 rounded-[2px] font-display font-bold text-[14px] text-white bg-[#59AD63] hover:bg-[#3F8F4B] transition-all duration-200 cursor-pointer active:scale-98 shadow-sm shadow-[#59AD63]/10 flex items-center justify-center"
          >
            Continue to Review
          </button>
        </div>
      </div>

      {/* Crop Modal Overlay */}
      {selectedImageForCrop && (
        <div className="absolute inset-0 bg-black/80 z-50 flex flex-col items-center justify-center p-6 animate-fadeIn">
          <div className="bg-slate-900 rounded-[8px] w-full max-w-[360px] p-5 shadow-2xl flex flex-col gap-4 border border-white/10">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2 text-white">
                <Crop size={18} className="text-emerald-500" />
                <span className="font-display font-bold text-sm">Crop Property Photo</span>
              </div>
              <button 
                onClick={cancelCrop}
                className="text-white/60 hover:text-white p-1 hover:bg-white/5 rounded-full transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Panning/Zooming Crop Viewport */}
            <div 
              className="w-full aspect-[4/3] relative overflow-hidden bg-black rounded-2xl border border-white/5 cursor-move touch-none"
              onPointerDown={(e) => {
                setIsDragging(true);
                setDragStart({ x: e.clientX, y: e.clientY });
                setPanStart({ x: pan.x, y: pan.y });
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (!isDragging) return;
                const dx = e.clientX - dragStart.x;
                const dy = e.clientY - dragStart.y;
                setPan({ x: panStart.x + dx, y: panStart.y + dy });
              }}
              onPointerUp={(e) => {
                setIsDragging(false);
                e.currentTarget.releasePointerCapture(e.pointerId);
              }}
              onPointerCancel={(e) => {
                setIsDragging(false);
                e.currentTarget.releasePointerCapture(e.pointerId);
              }}
            >
              <img
                src={URL.createObjectURL(selectedImageForCrop)}
                alt="Image to crop"
                draggable={false}
                style={{
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                  transformOrigin: "center",
                  width: "100%",
                  height: "100%",
                  objectFit: "contain",
                }}
                className="select-none pointer-events-none"
              />
              {/* Aspect grid lines helper */}
              <div className="absolute inset-0 border border-emerald-500/25 pointer-events-none grid grid-cols-3 grid-rows-3">
                <div className="border-r border-b border-white/10"></div>
                <div className="border-r border-b border-white/10"></div>
                <div className="border-b border-white/10"></div>
                <div className="border-r border-b border-white/10"></div>
                <div className="border-r border-b border-white/10"></div>
                <div className="border-b border-white/10"></div>
                <div className="border-r border-white/10"></div>
                <div className="border-r border-white/10"></div>
                <div></div>
              </div>
            </div>

            <div className="flex flex-col gap-1.5 mt-1">
              <div className="flex items-center justify-between text-xs text-white/60">
                <span>Drag to pan</span>
                <span>Zoom: {zoom.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min="1"
                max="3"
                step="0.05"
                value={zoom}
                onChange={(e) => setZoom(parseFloat(e.target.value))}
                className="w-full h-1.5 bg-white/20 rounded-lg appearance-none cursor-pointer accent-emerald-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 mt-3 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={cancelCrop}
                className="py-3 rounded-[2px] border border-white/15 hover:bg-white/5 font-semibold text-xs text-white transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveCroppedImage}
                className="py-3 rounded-[2px] bg-emerald-600 hover:bg-emerald-700 font-semibold text-xs text-white transition-colors shadow-lg active:scale-[0.98]"
              >
                Add Photo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Photo Source Selector Bottom Drawer / Modal */}
      {showSourceSelector && (
        <div 
          className="fixed inset-0 bg-black/40 z-50 flex flex-col justify-end"
          onClick={() => setShowSourceSelector(false)}
        >
          <div 
            className="bg-white rounded-t-[8px] p-5 shadow-2xl animate-slide-up flex flex-col gap-4 max-w-[420px] min-[1000px]:max-w-[500px] mx-auto w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-charcoal/6 pb-2.5">
              <span className="font-display font-bold text-sm text-black">Add Photo Option</span>
              <button 
                onClick={() => setShowSourceSelector(false)}
                className="p-1 hover:bg-slate-100 rounded-full transition-all"
                aria-label="Close"
              >
                <X size={18} className="text-charcoal" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3.5 py-2">
              <button
                type="button"
                onClick={() => {
                  setShowSourceSelector(false);
                  cameraInputRef.current?.click();
                }}
                className="flex flex-col items-center justify-center p-4 rounded-[8px] bg-slate-50 border border-charcoal/5 hover:border-emerald-600/30 transition-all gap-2"
              >
                <div className="p-3 rounded-full bg-emerald-50 text-emerald-600">
                  <Camera size={20} />
                </div>
                <span className="text-xs font-bold text-ink">Take Photo</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowSourceSelector(false);
                  photoInputRef.current?.click();
                }}
                className="flex flex-col items-center justify-center p-4 rounded-[8px] bg-slate-50 border border-charcoal/5 hover:border-emerald-600/30 transition-all gap-2"
              >
                <div className="p-3 rounded-full bg-sky-50 text-sky-600">
                  <UploadCloud size={20} />
                </div>
                <span className="text-xs font-bold text-ink">Upload from Gallery</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <BottomNav />
    </div>
  );
}
