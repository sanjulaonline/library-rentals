import multer from 'multer';

export const uploadCover = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024, files: 1, fields: 0 },
}).single('cover');
