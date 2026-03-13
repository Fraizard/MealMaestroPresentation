const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const logger = require('../../utils/logger');

/**
 * Nettoie et valide les URLs d'images
 * Gère le stockage des images Base64
 */
const sanitizeImageUrl = (url) => {
  if (!url) return null;

  // Gestion Base64 -> Fichier physique
  if (url.startsWith('data:image')) {
    try {
      const matches = url.match(/^data:image\/([a-zA-Z]+);base64,(.+)$/);
      if (!matches) return null;

      const ext = matches[1] === 'jpeg' ? 'jpg' : matches[1];
      const data = matches[2];
      const buffer = Buffer.from(data, 'base64');
      const fileName = `${uuidv4()}.${ext}`;

      // Chemin absolu pour le stockage
      const uploadDir = path.join(__dirname, '../../../uploads/recipes');
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }

      fs.writeFileSync(path.join(uploadDir, fileName), buffer);
      logger.info(`[Recipe] Saved base64 image: ${fileName}`);

      // Retourner URL relative
      return `/uploads/recipes/${fileName}`;
    } catch (err) {
      logger.error('[Recipe] Error saving base64 image:', err);
      return null;
    }
  }

  // Rejeter les blob URLs (non persistantes)
  if (url.startsWith('blob:')) {
    logger.info('[Recipe] Rejecting blob URL:', url.substring(0, 50) + '...');
    return null;
  }
  // Accepter les URLs HTTP/HTTPS valides
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }
  // Rejeter les autres formats non supportés
  return null;
};

/**
 * Supprime le fichier d'une recette s'il est local
 */
const deleteRecipeImage = (image_url) => {
  if (image_url && image_url.startsWith('/uploads/')) {
    try {
      const imagePath = path.join(__dirname, '../../../', image_url);
      if (fs.existsSync(imagePath)) {
        fs.unlinkSync(imagePath);
        logger.info(`[Recipe] Deleted image file: ${imagePath}`);
      }
    } catch (err) {
      logger.error('[Recipe] Error deleting image file:', err);
    }
  }
};

/**
 * Duplique le fichier physique d'une image s'il est local
 */
const duplicateImageFile = (oldUrl) => {
  if (!oldUrl || !oldUrl.startsWith('/uploads/')) return oldUrl;

  try {
    const oldPath = path.join(__dirname, '../../../', oldUrl);
    if (!fs.existsSync(oldPath)) {
      return oldUrl;
    }

    const ext = path.extname(oldPath);
    const fileName = `${uuidv4()}${ext}`;
    const uploadDir = path.join(__dirname, '../../../uploads/recipes');

    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    const newPath = path.join(uploadDir, fileName);
    fs.copyFileSync(oldPath, newPath);
    logger.info(`[Recipe] Duplicated image: ${fileName}`);

    return `/uploads/recipes/${fileName}`;
  } catch (err) {
    logger.error('[Recipe] Error duplicating image:', err);
    return oldUrl;
  }
};

module.exports = {
  sanitizeImageUrl,
  deleteRecipeImage,
  duplicateImageFile
};
