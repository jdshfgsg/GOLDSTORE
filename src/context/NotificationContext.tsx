import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api';
import { NotificationItem, PendingCounts } from '../types';
import { useAuth } from './AuthContext';

interface NotificationContextType {
  notifications: NotificationItem[];
  unreadCount: number;
  pendingCounts: PendingCounts;
  refreshNotifications: () => Promise<void>;
  markRead: (id?: number) => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [pendingCounts, setPendingCounts] = useState<PendingCounts>({
    customerTransfers: 0,
    supplierPayments: 0,
    mainDeposits: 0,
    totalPending: 0,
  });

  const refreshNotifications = async () => {
    if (!user) return;
    try {
      const data = await api.getNotifications();
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
      if (data.pendingCounts) {
        setPendingCounts(data.pendingCounts);
      }
    } catch (err) {
      // ignore transient poll errors
    }
  };

  useEffect(() => {
    if (user) {
      refreshNotifications();
      const interval = setInterval(refreshNotifications, 10000); // poll every 10 seconds
      return () => clearInterval(interval);
    }
  }, [user]);

  const markRead = async (id?: number) => {
    try {
      await api.markNotificationsRead(id);
      await refreshNotifications();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        pendingCounts,
        refreshNotifications,
        markRead,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = (): NotificationContextType => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
};
