// backend/services/expiration-checker.js
import { Op } from 'sequelize';
import { User, Item, Notification } from '../models/index.js';
import { sendExpirationEmail, isEmailConfigured } from './email.service.js';

/**
 * Calcule le nombre de jours entre aujourd'hui et une date d'expiration
 * @param {string} expirationDate - Date au format YYYY-MM-DD
 * @returns {number} - Nombre de jours (peut être négatif si déjà expiré)
 */
function daysUntilExpiry(expirationDate) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  const expiry = new Date(expirationDate);
  expiry.setHours(0, 0, 0, 0);
  
  const diffTime = expiry - today;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  return diffDays;
}

/**
 * Vérifie si une notification a déjà été envoyée pour cet item et ce nombre de jours
 * @param {number} userId - ID de l'utilisateur
 * @param {number} itemId - ID de l'item
 * @param {number} daysBefore - Nombre de jours avant expiration
 * @param {string} expirationDate - Date d'expiration
 * @returns {Promise<boolean>} - true si une notification a déjà été envoyée
 */
async function notificationAlreadySent(userId, itemId, daysBefore, expirationDate) {
  const notification = await Notification.findOne({
    where: {
      user_id: userId,
      item_id: itemId,
      days_before_expiry: daysBefore,
      expiration_date: expirationDate
    }
  });
  
  return !!notification;
}

/**
 * Enregistre qu'une notification a été envoyée
 * @param {number} userId - ID de l'utilisateur
 * @param {number} itemId - ID de l'item
 * @param {number} daysBefore - Nombre de jours avant expiration
 * @param {string} expirationDate - Date d'expiration
 */
async function recordNotificationSent(userId, itemId, daysBefore, expirationDate) {
  await Notification.create({
    user_id: userId,
    item_id: itemId,
    days_before_expiry: daysBefore,
    expiration_date: expirationDate
  });
}

/**
 * Vérifie et envoie les notifications pour les documents qui expirent bientôt
 * @param {number[]} daysToCheck - Tableau des jours avant expiration à vérifier (ex: [7, 3, 1, 0])
 */
export async function checkExpiringItems(daysToCheck = [7, 3, 1, 0]) {
  if (!isEmailConfigured()) {
    console.log('⚠️ Email non configuré. Les notifications ne seront pas envoyées.');
    console.log('   Configurez EMAIL_USER et EMAIL_PASS dans votre fichier .env');
    console.log('   Consultez CONFIGURATION_EMAIL.md pour plus d\'informations');
    return;
  }
  
  console.log('✅ Email configuré - Les notifications seront envoyées.');

  try {
    console.log(`\n🔍 Vérification des documents qui expirent bientôt...`);
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // Calculer les dates d'expiration à vérifier
    const datesToCheck = daysToCheck.map(days => {
      const date = new Date(today);
      date.setDate(date.getDate() + days);
      return date.toISOString().split('T')[0]; // Format YYYY-MM-DD
    });
    
    // Récupérer tous les items qui expirent aux dates spécifiées
    const expiringItems = await Item.findAll({
      where: {
        expiration_date: {
          [Op.in]: datesToCheck
        }
      },
      include: [{
        model: User,
        as: 'user',
        attributes: ['id', 'email', 'name']
      }]
    });
    
    if (expiringItems.length === 0) {
      console.log('✅ Aucun document n\'expire dans les prochains jours.');
      return;
    }
    
    console.log(`📧 ${expiringItems.length} document(s) à vérifier.`);
    
    let emailsSent = 0;
    let emailsFailed = 0;
    let alreadyNotified = 0;
    
    for (const item of expiringItems) {
      const daysUntil = daysUntilExpiry(item.expiration_date);
      
      // Vérifier si on doit envoyer une notification pour ce nombre de jours
      if (!daysToCheck.includes(daysUntil)) {
        continue;
      }
      
      // Vérifier si une notification a déjà été envoyée
      const alreadySent = await notificationAlreadySent(
        item.user_id,
        item.id,
        daysUntil,
        item.expiration_date
      );
      
      if (alreadySent) {
        alreadyNotified++;
        continue;
      }
      
      // Envoyer l'email
      const emailSent = await sendExpirationEmail({
        to: item.user.email,
        userName: item.user.name || 'Utilisateur',
        itemName: item.name,
        expirationDate: item.expiration_date,
        daysUntilExpiry: daysUntil
      });
      
      if (emailSent) {
        // Enregistrer que la notification a été envoyée
        await recordNotificationSent(
          item.user_id,
          item.id,
          daysUntil,
          item.expiration_date
        );
        emailsSent++;
      } else {
        emailsFailed++;
      }
    }
    
    console.log(`\n📊 Résumé des notifications:`);
    console.log(`   ✅ Emails envoyés: ${emailsSent}`);
    console.log(`   ⏭️  Déjà notifiés: ${alreadyNotified}`);
    if (emailsFailed > 0) {
      console.log(`   ❌ Échecs: ${emailsFailed}`);
    }
    
  } catch (error) {
    console.error('❌ Erreur lors de la vérification des expirations:', error);
  }
}

/**
 * Démarre le job périodique de vérification des expirations
 * @param {number} intervalMinutes - Intervalle en minutes entre les vérifications (défaut: 60 minutes)
 */
export function startExpirationChecker(intervalMinutes = 60) {
  console.log(`\n⏰ Démarrage du vérificateur d'expiration (vérification toutes les ${intervalMinutes} minutes)`);
  
  // Vérifier immédiatement au démarrage
  checkExpiringItems();
  
  // Puis vérifier périodiquement
  const intervalMs = intervalMinutes * 60 * 1000;
  setInterval(() => {
    checkExpiringItems();
  }, intervalMs);
  
  console.log(`✅ Vérificateur d'expiration démarré.`);
}

