const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
require("dotenv").config({ path: path.join(__dirname, ".env"), quiet: true });
const mongoose = require("mongoose");
const Product = require("./models/Product");
const prices = [
  3499,4999,36999,11999,
  139900,84990,64990,42990,
  8999,9990,44990,4999,
  799,699,999,599,
  2999,1899,1599,1299,
  3999,2499,2999,1999,
  799,2499,1499,999,
  1299,119999,850000,1250000,
  450000,1400000,950000,2999,
  1499,3999,145000,1299,
  799,699,999,499,
  89900,149900,6999,45999,
  1999,499,999,699,
  199,299,199,2499,
  999,299,1499,799,
  3499,8900,11999,6500
];
async function main() {
  const file = path.join(__dirname,"data","demo-products.json");
  const products = JSON.parse(fs.readFileSync(file,"utf8").replace(/^\uFEFF/,""));
  if (products.length !== prices.length) throw new Error("Catalog size mismatch");
  await mongoose.connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/chandan_marketplace", {serverSelectionTimeoutMS:5000});
  try {
    let updated = 0, unchanged = 0;
    for (let i=0;i<products.length;i++) {
      const item=products[i];
      const id=crypto.createHash("sha256").update("chandan-dummyjson-"+item.sourceId).digest("hex").slice(0,24);
      const result=await Product.updateOne({_id:id, price:item.price}, {$set:{price:prices[i]}});
      updated+=result.modifiedCount;
      if (!result.matchedCount) unchanged++;
    }
    products.forEach((item,i)=>{item.price=prices[i];});
    fs.writeFileSync(file,JSON.stringify(products,null,2)+"\n");
    console.log("Demo prices updated: "+updated+"; unmatched or previously edited: "+unchanged);
  } finally { await mongoose.disconnect(); }
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
