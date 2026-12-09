
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const {customApiError} = require('../error/customApiError');

const allowedTypes = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'image/gif': '.gif',
    'application/pdf': '.pdf'
};

const folder = path.join(__dirname, '../public/temp');

fs.mkdirSync(folder, { recursive: true });

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, folder);
    },

    filename: function (req, file, cb) {
        const extension = allowedTypes[file.mimetype];
        const uniqueName = crypto.randomUUID() + extension;

        cb(null, uniqueName);
    }
});

const fileFilter = (req, file, cb) => {
    if (!allowedTypes[file.mimetype]) {
        return cb(
            new customApiError(
                400,
                'Only JPEG, PNG, WebP, GIF and PDF files are allowed'
            )
        );
    }

    cb(null, true);
};

const limits = {
    fileSize: 10 * 1024 * 1024,
    files: 1
};

const upload = multer({
    storage,
    fileFilter,
    limits
});

module.exports = {
    uploadChatFile: upload.single('file')
};
