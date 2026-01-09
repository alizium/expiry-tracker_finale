// backend/services/email.service.js
import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
dotenv.config();

// Configuration du transporteur email
const createTransporter = () => {
  // Si les variables d'environnement sont définies, utiliser la configuration personnalisée
  if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
    return nodemailer.createTransport({
      host: process.env.EMAIL_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.EMAIL_PORT || '587', 10),
      secure: process.env.EMAIL_SECURE === 'true', // true pour 465, false pour autres ports
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
      }
    });
  }
  
  // Configuration par défaut (Gmail) - utilise uniquement les variables d'environnement
  return nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 587,
    secure: false,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    }
  });
};

const transporter = createTransporter();

/**
 * Envoie un email de notification d'expiration
 * @param {Object} options - Options de l'email
 * @param {string} options.to - Adresse email du destinataire
 * @param {string} options.userName - Nom de l'utilisateur
 * @param {string} options.itemName - Nom du document
 * @param {string} options.expirationDate - Date d'expiration (format YYYY-MM-DD)
 * @param {number} options.daysUntilExpiry - Nombre de jours avant expiration
 * @returns {Promise<boolean>} - true si l'email a été envoyé avec succès
 */
export async function sendExpirationEmail({ to, userName, itemName, expirationDate, daysUntilExpiry }) {
  try {
    const expirationDateObj = new Date(expirationDate);
    const formattedDate = expirationDateObj.toLocaleDateString('fr-FR', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });

    let urgencyLevel = 'info';
    let urgencyText = 'Rappel';
    let urgencySubject = 'Rappel d\'expiration';
    let urgencyColor = '#1f8f4e';
    
    if (daysUntilExpiry === 0) {
      urgencyLevel = 'critical';
      urgencyText = 'Expire aujourd\'hui';
      urgencySubject = 'Document expire aujourd\'hui';
      urgencyColor = '#dc3545';
    } else if (daysUntilExpiry === 1) {
      urgencyLevel = 'high';
      urgencyText = 'Expire demain';
      urgencySubject = 'Document expire demain';
      urgencyColor = '#ff9800';
    } else if (daysUntilExpiry <= 3) {
      urgencyLevel = 'medium';
      urgencyText = `Expire dans ${daysUntilExpiry} jours`;
      urgencySubject = `Document expire dans ${daysUntilExpiry} jours`;
      urgencyColor = '#ffc107';
    } else {
      urgencyText = `Expire dans ${daysUntilExpiry} jours`;
      urgencySubject = `Rappel: document expire dans ${daysUntilExpiry} jours`;
    }

    // Configuration de l'expéditeur avec nom d'affichage
    const fromName = process.env.EMAIL_FROM_NAME || 'Expiry Tracker';
    const fromEmail = process.env.EMAIL_USER || 'noreply@expiry-tracker.com';
    const fromAddress = `${fromName} <${fromEmail}>`;

    const mailOptions = {
      from: fromAddress,
      to: to,
      replyTo: process.env.EMAIL_REPLY_TO || fromEmail,
      subject: `${urgencySubject} - ${itemName}`,
      headers: {
        'X-Mailer': 'Expiry Tracker',
        'X-Priority': daysUntilExpiry === 0 ? '1' : daysUntilExpiry <= 3 ? '2' : '3',
        'List-Unsubscribe': `<${process.env.FRONTEND_URL || 'http://127.0.0.1:3001'}/profile.html>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click'
      },
      html: `
        <!DOCTYPE html>
        <html lang="fr">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Notification d'expiration</title>
        </head>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background: linear-gradient(135deg, ${urgencyColor} 0%, #1f8f4e 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
            <h1 style="color: white; margin: 0; font-size: 24px;">Notification d'expiration</h1>
          </div>
          
          <div style="background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; border: 1px solid #e0e0e0;">
            <p style="font-size: 16px;">Bonjour <strong>${userName}</strong>,</p>
            
            <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid ${urgencyColor};">
              <h2 style="margin-top: 0; color: ${urgencyColor};">
                ${urgencyText}
              </h2>
              <p style="font-size: 18px; margin: 10px 0;">
                <strong>${itemName}</strong>
              </p>
              <p style="margin: 10px 0; color: #666;">
                Date d'expiration : <strong style="color: ${urgencyColor};">${formattedDate}</strong>
              </p>
            </div>
            
            ${daysUntilExpiry === 0 ? `
              <div style="background: #fff3cd; border: 1px solid #ffc107; padding: 15px; border-radius: 5px; margin: 20px 0;">
                <p style="margin: 0; color: #856404;">
                  <strong>Action requise :</strong> Ce document expire aujourd'hui. Veuillez le renouveler ou le mettre à jour dès que possible pour éviter tout problème.
                </p>
              </div>
            ` : daysUntilExpiry <= 3 ? `
              <div style="background: #fff3cd; border: 1px solid #ffc107; padding: 15px; border-radius: 5px; margin: 20px 0;">
                <p style="margin: 0; color: #856404;">
                  <strong>Rappel important :</strong> Pensez à renouveler ce document avant son expiration pour maintenir sa validité.
                </p>
              </div>
            ` : ''}
            
            <p style="color: #333; font-size: 15px; line-height: 1.8; margin: 20px 0;">
              Nous vous informons que le document "${itemName}" enregistré dans votre compte Expiry Tracker ${daysUntilExpiry === 0 ? 'expire aujourd\'hui' : daysUntilExpiry === 1 ? 'expire demain' : `expire dans ${daysUntilExpiry} jours`}. 
              ${daysUntilExpiry === 0 ? 'Il est important de prendre les mesures nécessaires pour le renouveler ou le mettre à jour immédiatement.' : 'Nous vous recommandons de vérifier sa validité et de procéder au renouvellement si nécessaire.'}
            </p>
            
            <p style="color: #333; font-size: 15px; line-height: 1.8; margin: 20px 0;">
              Vous pouvez consulter tous vos documents et gérer leurs dates d'expiration directement depuis votre tableau de bord en cliquant sur le bouton ci-dessous.
            </p>
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="${process.env.FRONTEND_URL || 'http://127.0.0.1:3001'}/dashboard.html" 
                 style="background: #1f8f4e; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold;">
                Voir mes documents
              </a>
            </div>
            
            <hr style="margin: 30px 0; border: none; border-top: 1px solid #e0e0e0;">
            
            <p style="color: #666; font-size: 14px; margin: 0;">
              Cette notification a été envoyée automatiquement par <strong>Expiry Tracker</strong>.<br>
              Vous recevez cet email car vous avez des documents enregistrés dans votre compte.
            </p>
          </div>
        </body>
        </html>
      `,
      text: `
Bonjour ${userName},

Notification d'expiration de document

${urgencyText}

Document concerne: ${itemName}
Date d'expiration: ${formattedDate}

${daysUntilExpiry === 0 ? 'Ce document expire aujourd\'hui. Veuillez le renouveler ou le mettre à jour dès que possible pour éviter tout problème.' : daysUntilExpiry === 1 ? 'Ce document expire demain. Nous vous recommandons de vérifier sa validité et de procéder au renouvellement si nécessaire.' : `Ce document expire dans ${daysUntilExpiry} jours. Nous vous recommandons de vérifier sa validité et de procéder au renouvellement si nécessaire.`}

Vous pouvez consulter tous vos documents et gérer leurs dates d'expiration directement depuis votre tableau de bord.

Acceder au tableau de bord: ${process.env.FRONTEND_URL || 'http://127.0.0.1:3001'}/dashboard.html

Cette notification a ete envoyee automatiquement par Expiry Tracker. Vous recevez cet email car vous avez des documents enregistres dans votre compte.

Si vous ne souhaitez plus recevoir ces notifications, vous pouvez modifier vos preferences dans votre profil.

---
Expiry Tracker - Gestionnaire de documents
Pour toute question, contactez-nous via votre compte.
      `.trim()
    };

    const info = await transporter.sendMail(mailOptions);
    console.log(`✅ Email de notification envoyé à ${to} pour "${itemName}" (expire dans ${daysUntilExpiry} jour(s))`);
    return true;
  } catch (error) {
    console.error(`❌ Erreur lors de l'envoi de l'email à ${to}:`, error.message);
    return false;
  }
}

/**
 * Vérifie la configuration email
 * @returns {boolean} - true si la configuration est valide
 */
export function isEmailConfigured() {
  return !!(process.env.EMAIL_USER && process.env.EMAIL_PASS);
}

