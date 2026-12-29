const multer = require("multer");
const path = require("path");
const {sanitizeImage}=require("../services/imageSecurity");
const {limiter}=require("./rateLimits");
const uploadRate=limiter("image-upload-ip",30);
let activeUploads=0;

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const allowedExtensions = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
};

const fileFilter = (req, file, cb) => {
  const extension = path.extname(file.originalname || "").toLowerCase();
  const validExtensions = allowedExtensions[file.mimetype];

  if (!validExtensions || !validExtensions.includes(extension)) {
    return cb(new Error("Only JPG, PNG, or WebP photos are allowed"));
  }
  return cb(null, true);
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_SIZE,
    files: 1,
    fields: 20,
    fieldSize: 10 * 1024,
  },
  fileFilter,
});

// Preserve the existing route usage: upload.single("image").
// Convert Multer errors to readable JSON instead of an HTML error page.
const originalSingle = upload.single.bind(upload);
upload.single = (fieldName) => {
  const singleMiddleware = originalSingle(fieldName);
  return (req, res, next) => uploadRate(req,res,()=>{
    if(activeUploads>=8)return res.status(503).json({message:"Photo service busy. Try again shortly."});
    activeUploads++; let released=false; const release=()=>{if(!released){released=true;activeUploads--;}};
    res.once("finish",release);res.once("close",release);
    singleMiddleware(req, res, async (error) => {
      if (!error) {
        if (!req.file) return next();
        try { await sanitizeImage(req.file); return next(); }
        catch (e) { return res.status(e.status||400).json({message:"Invalid or oversized photo. Upload a readable JPG, PNG, or WebP image."}); }
      }

      if (error instanceof multer.MulterError) {
        if (error.code === "LIMIT_FILE_SIZE") {
          return res.status(413).json({ message: "Photo must be 5 MB or smaller" });
        }
        return res.status(400).json({ message: `Upload rejected: ${error.message}` });
      }
      return res.status(400).json({ message: error.message || "Invalid photo upload" });
    });
  });
};

module.exports = upload;
