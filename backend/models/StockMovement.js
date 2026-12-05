const mongoose = require('mongoose');
const { Schema } = mongoose;
const ref = (model, required = true) => ({ type: Schema.Types.ObjectId, ref: model, required });
const text = (required = true) => ({ type: String, trim: true, required, maxlength: 200 });
const integer = (min = 0) => ({ type: Number, required: true, min, validate: Number.isSafeInteger });

const schema = new Schema({
    storeId: ref('Store'),
    productId: ref('Product'),
    userId: ref('User'),
    type: {type:String,
    enum:['opening','receipt','sale','adjustment','return'],
    required:true},
    quantityDelta: {type:Number,
    required:true,
    validate:v=>Number.isSafeInteger(v)&&v!==0},
    stockAfter: integer(),
    saleId: ref('Sale',false),
    reason: text(false)
}, { timestamps: true });
schema.index({storeId:1,productId:1,createdAt:-1});
module.exports = mongoose.model('StockMovement', schema);
