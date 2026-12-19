import { Request, Response, NextFunction, RequestHandler } from "express";
import multer from "multer";
import sharp from "sharp";
import { titleDeedUpload, PHOTOS_FIELD, MIN_FILE_SIZE_BYTES } from "../libs/multer";

const TITLE_DEED_MIN_SHORT_SIDE_PX = 600;
const TITLE_DEED_MIN_LONG_SIDE_PX = 900;

const handleUploadError = (err: unknown, res: Response, maxFiles: number) => {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_COUNT") {
      res.status(400).json({ error: `At most ${maxFiles} images are allowed` });
      return;
    }
    // multer's code for a wrong field name or more files than the maximum
    if (err.code === "LIMIT_UNEXPECTED_FILE") {
      res.status(400).json({ error: `Send 1 to ${maxFiles} images in the "${PHOTOS_FIELD}" field` });
      return;
    }
    if (err.code === "LIMIT_FILE_SIZE") {
      res.status(400).json({ error: "Each image must be at most 5 MB" });
      return;
    }
  }
  if (err instanceof Error) {
    res.status(400).json({ error: err.message });
    return;
  }
  res.status(500).json({ error: "Upload failed" });
};

const checkDimensions = async (files: Express.Multer.File[]): Promise<string | null> => {
  for (const file of files) {
    const { width = 0, height = 0 } = await sharp(file.buffer).metadata();
    const shortSide = Math.min(width, height);
    const longSide = Math.max(width, height);
    if (shortSide < TITLE_DEED_MIN_SHORT_SIDE_PX || longSide < TITLE_DEED_MIN_LONG_SIDE_PX) {
      return `Each image must be at least ${TITLE_DEED_MIN_SHORT_SIDE_PX}×${TITLE_DEED_MIN_LONG_SIDE_PX}px (short side × long side)`;
    }
  }
  return null;
};

export const titleDeedUploadMiddleware = (maxFiles: number): RequestHandler => {
  const upload = titleDeedUpload(maxFiles).array(PHOTOS_FIELD, maxFiles);

  return (req: Request, res: Response, next: NextFunction) => {
    upload(req, res, async (err) => {
      if (err) {
        handleUploadError(err, res, maxFiles);
        return;
      }

      const files = req.files as Express.Multer.File[] | undefined;

      if (!files || files.length === 0) {
        res.status(400).json({ error: "At least 1 image is required" });
        return;
      }

      const tooSmall = files.find((f) => f.size < MIN_FILE_SIZE_BYTES);
      if (tooSmall) {
        res.status(400).json({ error: `Each image must be at least ${MIN_FILE_SIZE_BYTES / 1024} KB` });
        return;
      }

      const dimensionError = await checkDimensions(files);
      if (dimensionError) {
        res.status(400).json({ error: dimensionError });
        return;
      }

      next();
    });
  };
};
