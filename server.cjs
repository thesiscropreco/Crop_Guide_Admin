// server.cjs
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const path = require("path");

// 1) Admin SDK
const admin = require("firebase-admin");
const serviceAccount = require("./service-account.json");
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});
const firestoreAdmin = admin.firestore();
const FieldValue = admin.firestore.FieldValue;

// 2) Express + body parsers
const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));

// 3) Multer storage
const storage = multer.diskStorage({
  destination(req, file, cb) {
    const sub =
      file.fieldname === "pdf"
        ? "firebase_storage/pdfs"
        : "firebase_storage/images";
    cb(null, path.join(__dirname, "public", sub));
  },
  filename(_req, file, cb) {
    cb(null, `${Date.now()}${path.extname(file.originalname)}`);
  },
});
const upload = multer({ storage });

// 4) Upload route: files + form fields + Firestore write
app.post(
  "/api/upload",
  upload.fields([
    { name: "image", maxCount: 1 },
    { name: "pdf", maxCount: 1 },
  ]),
  async (req, res) => {
    try {
      console.log("REQ.BODY ➔", req.body);
      console.log("REQ.FILES➔", req.files);

      // a) read & parse
      const title = req.body.title || "";
      const cropName = req.body.cropName || "";
      const seasons = JSON.parse(req.body.seasons || "[]");
      const months = JSON.parse(req.body.months || "[]");

      // b) build URLs
      const imageUrl = req.files.image?.[0]?.filename
        ? `/firebase_storage/images/${req.files.image[0].filename}`
        : null;
      const pdfUrl = req.files.pdf?.[0]?.filename
        ? `/firebase_storage/pdfs/${req.files.pdf[0].filename}`
        : null;

      // c) write to Firestore
      const docRef = await firestoreAdmin
        .collection("crop_recommendation_tb")
        .add({
          title,
          crop_name: cropName,
          season: seasons,
          month: months,
          cover_img: imageUrl,
          pdf_link: pdfUrl,
          date_created: FieldValue.serverTimestamp(),
        });
      console.log("✏️ Wrote doc:", docRef.id);

      // d) respond with ID + URLs
      return res.json({ id: docRef.id, imageUrl, pdfUrl });
    } catch (err) {
      console.error("🔥 Upload error:", err);
      return res.status(500).json({ error: err.message });
    }
  }
);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () =>
  console.log(`🚀 Server listening on http://localhost:${PORT}`)
);
