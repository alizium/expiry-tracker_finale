// backend/routes/test.routes.js
import express from "express";
import { requireAuth } from "../middleware/auth.js";
import {
  testEmail,
  forceExpirationCheck,
  checkEmailConfig
} from "../controllers/test.controller.js";

const router = express.Router();

// GET /api/test/email-config - Vérifier la configuration email (sans auth)
router.get("/email-config", checkEmailConfig);

// POST /api/test/send-email - Envoyer un email de test (nécessite auth)
router.post("/send-email", requireAuth, testEmail);

// POST /api/test/check-expirations - Forcer la vérification des expirations (nécessite auth)
router.post("/check-expirations", requireAuth, forceExpirationCheck);

export default router;
