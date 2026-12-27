import { RequestHandler } from "express";
import multer from "multer";

const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png"];
export const MIN_FILE_SIZE_BYTES = 50 * 1024; // 50 KB
const MAX_FILE_SIZE_MB = 5;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;
export const PHOTOS_FIELD = "photoList";

const imageFileFilter: multer.Options["fileFilter"] = (_req, file, cb) => {
  if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("Only JPG and PNG images are allowed"));
  }
};

export const titleDeedUpload = (maxFiles: number) =>
  multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_FILE_SIZE_BYTES, files: maxFiles },
    fileFilter: imageFileFilter,
  });

// 1 to maxPhotos photos are required. Anything wrong with them answers 400 with all the rules.
export const photosUpload = (maxPhotos: number): RequestHandler => {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_FILE_SIZE_BYTES },
    fileFilter: imageFileFilter,
  }).array(PHOTOS_FIELD, maxPhotos);

  return (req, res, next) => {
    upload(req, res, (err) => {
      if (err || !req.files?.length) {
        res.status(400).json({
          error: `Send 1 to ${maxPhotos} JPG or PNG images of up to ${MAX_FILE_SIZE_MB} MB each in the "${PHOTOS_FIELD}" field`,
        });
        return;
      }
      next();
    });
  };
};
