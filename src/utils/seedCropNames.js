import { db } from "../config/firebase-config";
import { doc, writeBatch } from "firebase/firestore";

const CROP_TYPES = [
    ["JzAX5bPbIyanKVN7szvl", "Plantation Crops / Plantasyon"],
    ["PQdvZWGdxDOJlgdp2IsR", "Fruits / Prutas"],
    ["fjecDdIVr49w43DWvhTV", "Legumes / Legumbre"],
    ["qQIIvSDIkZaNMvXDWobW", "Vegetables / Gulay"],
    ["s67cWiOLR3zhxdpHJyEA", "Spice and Herbs / Pampalasa"],
    ["tyxGPYP3j8ZBVYcGCJUy", "Root Crops / Ugat"],
];

export async function seedCropNames() {
    const batch = writeBatch(db);
    CROP_TYPES.forEach(([id, crop_type_name]) => {
        batch.set(doc(db, "crop_type_list", id), { crop_type_name });
    });
    await batch.commit();
    return CROP_TYPES.length;
}