const { upload } = require('../cloudinary');

const uploadSingle = upload.single('file');

module.exports = { uploadSingle };
