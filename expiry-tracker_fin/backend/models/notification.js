// backend/models/notification.js
import { DataTypes } from "sequelize";
import { sequelize } from "../config/db.js";

const Notification = sequelize.define(
  "Notification",
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    user_id: { type: DataTypes.INTEGER, allowNull: false },
    item_id: { type: DataTypes.INTEGER, allowNull: false },
    days_before_expiry: { type: DataTypes.INTEGER, allowNull: false }, // 7, 3, 1, 0 jours
    sent_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    expiration_date: { type: DataTypes.DATEONLY, allowNull: false }, // Date d'expiration au moment de l'envoi
  },
  {
    tableName: "notifications",
    timestamps: true,
    createdAt: "sent_at",
    updatedAt: false,
  }
);

export default Notification;

