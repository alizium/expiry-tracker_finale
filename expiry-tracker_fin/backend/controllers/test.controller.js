// backend/controllers/test.controller.js
import { sendExpirationEmail, isEmailConfigured } from '../services/email.service.js';
import { checkExpiringItems } from '../services/expiration-checker.js';
import { User } from '../models/index.js';

/**
 * Test d'envoi d'email - Envoie un email de test à l'utilisateur connecté
 */
export async function testEmail(req, res) {
  try {
    if (!isEmailConfigured()) {
      return res.status(400).json({ 
        error: 'Email non configuré',
        message: 'Configurez EMAIL_USER et EMAIL_PASS dans votre fichier .env'
      });
    }

    const user = await User.findByPk(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'Utilisateur non trouvé' });
    }

    // Envoyer un email de test
    const testDate = new Date();
    testDate.setDate(testDate.getDate() + 7); // Dans 7 jours
    
    const emailSent = await sendExpirationEmail({
      to: user.email,
      userName: user.name || 'Utilisateur de test',
      itemName: 'Document de test',
      expirationDate: testDate.toISOString().split('T')[0],
      daysUntilExpiry: 7
    });

    if (emailSent) {
      return res.json({ 
        success: true,
        message: `Email de test envoyé avec succès à ${user.email}`,
        email: user.email
      });
    } else {
      return res.status(500).json({ 
        error: 'Échec de l\'envoi de l\'email',
        message: 'Vérifiez les logs du serveur pour plus de détails'
      });
    }
  } catch (error) {
    console.error('Erreur testEmail:', error);
    return res.status(500).json({ 
      error: 'Erreur serveur',
      message: error.message
    });
  }
}

/**
 * Force la vérification immédiate des documents qui expirent
 */
export async function forceExpirationCheck(req, res) {
  try {
    if (!isEmailConfigured()) {
      return res.status(400).json({ 
        error: 'Email non configuré',
        message: 'Configurez EMAIL_USER et EMAIL_PASS dans votre fichier .env'
      });
    }

    // Forcer la vérification immédiate
    await checkExpiringItems([7, 3, 1, 0]);

    return res.json({ 
      success: true,
      message: 'Vérification des expirations effectuée. Vérifiez les logs du serveur et votre boîte email.'
    });
  } catch (error) {
    console.error('Erreur forceExpirationCheck:', error);
    return res.status(500).json({ 
      error: 'Erreur serveur',
      message: error.message
    });
  }
}

/**
 * Vérifie la configuration email
 */
export function checkEmailConfig(req, res) {
  const configured = isEmailConfigured();
  
  return res.json({
    configured,
    email_user: configured ? process.env.EMAIL_USER : null,
    email_host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    email_port: process.env.EMAIL_PORT || '587',
    message: configured 
      ? 'Email configuré correctement' 
      : 'Email non configuré - Configurez EMAIL_USER et EMAIL_PASS dans .env'
  });
}
