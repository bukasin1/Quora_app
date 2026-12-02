import { Router } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import { updateProfileSchema } from '@quorum/shared';
import { prisma } from '../../lib/prisma';
import { body } from '../../middleware/validate';
import { auth, requireAuth } from '../../middleware/auth';
import { badRequest } from '../../lib/errors';
import { toSessionUser } from '../../lib/serializers';

export const meRouter = Router();
meRouter.use(requireAuth);

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_AVATAR_BYTES, files: 1 },
});

meRouter.patch('/', async (req, res) => {
  const input = body(req, updateProfileSchema);
  const user = await prisma.user.update({ where: { id: auth(req).userId }, data: input });
  res.json({ user: toSessionUser(user) });
});

meRouter.put(
  '/avatar',
  (req, res, next) => {
    upload.single('avatar')(req, res, (err: unknown) => {
      if (err instanceof multer.MulterError) {
        next(
          badRequest(
            err.code === 'LIMIT_FILE_SIZE' ? 'Images must be 2 MB or smaller' : err.message,
          ),
        );
        return;
      }
      next(err);
    });
  },
  async (req, res) => {
    if (!req.file) throw badRequest('Choose an image to upload');
    let data: Buffer;
    try {
      // Re-encoding strips metadata (e.g. GPS) and rejects anything that is not a real image.
      data = await sharp(req.file.buffer, { limitInputPixels: 40_000_000 })
        .rotate()
        .resize(256, 256, { fit: 'cover' })
        .webp({ quality: 85 })
        .toBuffer();
    } catch {
      throw badRequest('That file is not a supported image');
    }
    const userId = auth(req).userId;
    const [, user] = await prisma.$transaction([
      prisma.avatar.upsert({
        where: { userId },
        create: { userId, data, mimeType: 'image/webp' },
        update: { data, mimeType: 'image/webp' },
      }),
      prisma.user.update({ where: { id: userId }, data: { avatarVersion: { increment: 1 } } }),
    ]);
    res.json({ user: toSessionUser(user) });
  },
);

meRouter.delete('/avatar', async (req, res) => {
  const userId = auth(req).userId;
  await prisma.avatar.deleteMany({ where: { userId } });
  const user = await prisma.user.update({ where: { id: userId }, data: { avatarVersion: 0 } });
  res.json({ user: toSessionUser(user) });
});
