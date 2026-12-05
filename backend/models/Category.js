const mongoose = require('mongoose');
const { Schema } = mongoose;
const ref = (model, required = true) => ({ type: Schema.Types.ObjectId, ref: model, required });
const text = (required = true) => ({ type: String, trim: true, required, maxlength: 200 });
const integer = (min = 0) => ({ type: Number, required: true, min, validate: Number.isSafeInteger });

const schema = new Schema({
    storeId: ref('Store'),
    name: text()
}, { timestamps: true });
schema.index({storeId:1,name:1},{unique:true});
module.exports = mongoose.model('Category', schema);
