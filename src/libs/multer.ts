import { RequestHandler } from "express";
import multer from "multer";

const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png"];
export const MIN_FILE_SIZE_BYTES = 50 * 1024; // 50 KB
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_FILES = 3;
export const TITLE_DEEDS_FIELD = "images";
const MAX_PHOTOS = 10;
const PHOTOS_FIELD = "photoList";

const imageFileFilter: multer.Options["fileFilter"] = (_req, file, cb) => {
  if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("Only JPG and PNG images are allowed"));
  }
};

export const titleDeedUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES, files: MAX_FILES },
  fileFilter: imageFileFilter,
});

// Upload errors answer 400 with a message that says what to fix (multer's own errors end up as a 500 page).
// Sending more than maxPhotos files, or the wrong field name, are both LIMIT_UNEXPECTED_FILE.
// The minimum (1) is checked in each controller.
export const photosUpload = (maxPhotos = MAX_PHOTOS): RequestHandler => {
  const photosArray = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_FILE_SIZE_BYTES, files: maxPhotos },
    fileFilter: imageFileFilter,
  }).array(PHOTOS_FIELD, maxPhotos);

  return (req, res, next) => {
    photosArray(req, res, (err: unknown) => {
      if (!err) {
        next();
        return;
      }
      if (err instanceof multer.MulterError) {
        const messages: Record<string, string> = {
          LIMIT_FILE_SIZE: `Each image must be at most ${MAX_FILE_SIZE_BYTES / 1024 / 1024} MB`,
          LIMIT_FILE_COUNT: `At most ${maxPhotos} images are allowed`,
          LIMIT_UNEXPECTED_FILE: `Send 1 to ${maxPhotos} images in the "${PHOTOS_FIELD}" field`,
        };
        res.status(400).json({ error: messages[err.code] ?? err.message });
        return;
      }
      res.status(400).json({ error: err instanceof Error ? err.message : "Upload failed" });
    });
  };
};
