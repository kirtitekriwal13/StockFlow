const mongoose = require('mongoose');
const { Schema } = mongoose;
const ref = (model, required = true) => ({ type: Schema.Types.ObjectId, ref: model, required });
const text = (required = true) => ({ type: String, trim: true, required, maxlength: 200 });
const integer = (min = 0) => ({ type: Number, required: true, min, validate: Number.isSafeInteger });

const schema = new Schema({
    storeId: ref('Store'),
    cashierId: ref('User'),
    customerSnapshot: {name:String,phone:String,email:String},
    customerRequestKey: String,
    customerId: ref('Customer',false),
    invoiceNo: text(),
    checkoutKey: text(),
    items: {type:[new Schema({productId:ref('Product'),
    name:text(),
    sku:text(),
    quantity:integer(1),
    unitPricePaise:integer(),
    lineTotalPaise:integer()},
    {_id:false})],
    required:true,
    validate: v => v.length > 0},
    subtotalPaise: integer(),
    discountPaise: integer(),
    taxPaise: integer(),
    totalPaise: integer(),
    paymentMethod: {type:String,
    enum:['cash','upi','card'],
    required:true}
}, { timestamps: true });
schema.index({storeId:1,invoiceNo:1},{unique:true});
schema.index({storeId:1,checkoutKey:1},{unique:true});
schema.index({storeId:1,createdAt:-1});
module.exports = mongoose.model('Sale', schema);
