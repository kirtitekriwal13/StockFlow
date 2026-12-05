const mongoose = require('mongoose');
const { Schema } = mongoose;
const ref = (model, required = true) => ({ type: Schema.Types.ObjectId, ref: model, required });
const text = (required = true) => ({ type: String, trim: true, required, maxlength: 200 });
const integer = (min = 0) => ({ type: Number, required: true, min, validate: Number.isSafeInteger });

const schema = new Schema({
    storeId: ref('Store'),
    name: text(),
    sku: text(),
    barcode: text(),
    categoryId: ref('Category',false),
    supplierId: ref('Supplier',false),
    pricePaise: integer(),
    costPaise: integer(),
    stock: integer(),
    lowStockThreshold: { ...integer(),
    default:5 },
    active: {type:Boolean,
    default:true}
}, { timestamps: true });
schema.index({storeId:1,sku:1},{unique:true});
schema.index({storeId:1,barcode:1},{unique:true});
schema.index({storeId:1,name:1});
module.exports = mongoose.model('Product', schema);
