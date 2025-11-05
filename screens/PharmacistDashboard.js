import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, FlatList } from 'react-native';
import { COLORS, SIZES } from '../Theme';
import { db, auth } from '../firebaseConfig';
import { ref, onValue, get } from 'firebase/database';
import { Ionicons } from '@expo/vector-icons';

export default function PharmacistDashboard({ navigation }) {
  const [loading, setLoading] = useState(true);
  const [totalMedicines, setTotalMedicines] = useState(0);
  const [lowStockMedicines, setLowStockMedicines] = useState([]);
  const [unreadClients, setUnreadClients] = useState(0);
  const [unreadDoctors, setUnreadDoctors] = useState(0);

  // Load Medicines
  useEffect(() => {
    const medicinesRef = ref(db, 'medicines');
    const unsubscribeMedicines = onValue(medicinesRef, snapshot => {
      const data = snapshot.val() || {};
      setTotalMedicines(Object.keys(data).length);

      const lowStock = Object.entries(data)
        .filter(([id, med]) => med.quantity <= 5)
        .map(([id, med]) => ({ id, ...med }));
      setLowStockMedicines(lowStock);

      setLoading(false);
    });

    return () => unsubscribeMedicines();
  }, []);

  // Load Unread Messages
  useEffect(() => {
    const userId = auth.currentUser.uid;
    const usersRef = ref(db, 'users');

    const unsubscribeUsers = onValue(usersRef, async snapshot => {
      const data = snapshot.val() || {};

      const clients = Object.keys(data).filter(uid => uid !== userId && data[uid].role === 'Patient');
      const doctors = Object.keys(data).filter(uid => uid !== userId && data[uid].role === 'Doctor');

      const countUnread = async (uids) => {
        let count = 0;
        for (const uid of uids) {
          const chatId = [userId, uid].sort().join('_');
          const messagesRef = ref(db, `chats/${chatId}/messages`);
          const snapshot = await get(messagesRef);
          if (snapshot.exists()) {
            const msgs = snapshot.val();
            count += Object.values(msgs).filter(m => !m.read && m.senderId !== userId).length;
          }
        }
        return count;
      };

      setUnreadClients(await countUnread(clients));
      setUnreadDoctors(await countUnread(doctors));
    });

    return () => unsubscribeUsers();
  }, []);

  const quickActions = [
    { name: 'Manage Inventory', icon: 'cube', screen: 'ManageInventory', color: COLORS.primary },

    { name: 'Chat with Clients', icon: 'chatbubbles', screen: 'ClientChat', color: COLORS.info, badge: unreadClients },
    { name: 'Chat with Doctors', icon: 'people', screen: 'DoctorChat', color: COLORS.success, badge: unreadDoctors },
  ];

  const renderQuickAction = (item) => (
    <TouchableOpacity
      key={item.name}
      style={[styles.card, { borderLeftWidth: 4, borderLeftColor: item.color }]}
      onPress={() => navigation.navigate(item.screen)}
    >
      <Ionicons name={item.icon} size={36} color={item.color} style={styles.cardIcon} />
      <Text style={styles.cardText}>{item.name}</Text>
      {item.badge > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{item.badge}</Text>
        </View>
      )}
    </TouchableOpacity>
  );

  const renderLowStockMedicine = ({ item }) => (
    <TouchableOpacity 
      style={styles.listCard} 
      onPress={() => navigation.navigate('Inventory')}
    >
      <Text style={styles.listText}>{item.name} (Qty: {item.quantity})</Text>
      <Ionicons name="alert-circle" size={20} color={COLORS.warning} />
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.scrollView} contentContainerStyle={styles.contentContainer}>
      <Text style={styles.header}>Pharmacist Dashboard</Text>

      {/* Stats */}
      <View style={styles.statsContainer}>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{totalMedicines}</Text>
          <Text style={styles.statLabel}>Total Medicines</Text>
        </View>
        <View style={[styles.statCard, { backgroundColor: COLORS.warning + '20' }]}>
          <Text style={styles.statNumber}>{lowStockMedicines.length}</Text>
          <Text style={styles.statLabel}>Low Stock</Text>
        </View>
      </View>

      {/* Quick Actions */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        {quickActions.map(renderQuickAction)}
      </View>

      {/* Low Stock Medicines */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Low Stock Medicines</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Inventory')}>
            <Text style={styles.viewAllText}>View All →</Text>
          </TouchableOpacity>
        </View>
        {lowStockMedicines.length > 0 ? (
          <FlatList 
            data={lowStockMedicines} 
            renderItem={renderLowStockMedicine} 
            keyExtractor={item => item.id} 
            scrollEnabled={false}
          />
        ) : (
          <Text style={styles.emptyText}>No low-stock medicines!</Text>
        )}
      </View>

      {/* Daily Tip */}
      <View style={[styles.section, { marginBottom: 15 }]}>
        <Text style={styles.sectionTitle}>Daily Tip</Text>
        <View style={styles.tipCard}>
          <Ionicons name="information-circle" size={36} color={COLORS.primary} />
          <View style={{ marginLeft: 15, flex: 1 }}>
            <Text style={styles.tipTitle}>Check Expiry Dates</Text>
            <Text style={styles.tipText}>Regularly verify medicine expiry dates to avoid losses.</Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.background },
  scrollView: { flex: 1, backgroundColor: COLORS.background },
  contentContainer: { padding: SIZES.padding, paddingBottom: 30 },
  header: { fontSize: 24, fontWeight: '700', color: COLORS.text, marginBottom: 20 },
  statsContainer: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 25 },
  statCard: { flex: 1, backgroundColor: COLORS.card, padding: 20, borderRadius: SIZES.radius, marginRight: 10, alignItems: 'center', shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 3.84, elevation: 5 },
  statNumber: { fontSize: 28, fontWeight: '700', color: COLORS.text },
  statLabel: { fontSize: 14, color: COLORS.lightGray, marginTop: 5 },
  section: { marginBottom: 25 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  sectionTitle: { fontSize: 20, fontWeight: '600', color: COLORS.text },
  viewAllText: { color: COLORS.primary, fontWeight: '600', fontSize: 14 },
  card: { backgroundColor: COLORS.card, borderRadius: SIZES.radius, padding: 20, marginBottom: 12, flexDirection: 'row', alignItems: 'center', shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 3.84, elevation: 5 },
  cardIcon: { marginRight: 15 },
  cardText: { fontSize: SIZES.font + 2, fontWeight: '600', color: COLORS.text },
  badge: { position: 'absolute', right: 15, top: 10, backgroundColor: 'red', borderRadius: 10, paddingHorizontal: 6, paddingVertical: 2 },
  badgeText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  listCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: COLORS.card, padding: 15, borderRadius: SIZES.radius, marginBottom: 10, shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 2, elevation: 2 },
  listText: { fontSize: 14, color: COLORS.text },
  emptyText: { color: COLORS.lightGray, textAlign: 'center', marginTop: 10 },
  tipCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.card, padding: 15, borderRadius: SIZES.radius, shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 2, elevation: 2 },
  tipTitle: { fontSize: 16, fontWeight: '600', color: COLORS.text },
  tipText: { fontSize: 14, color: COLORS.lightGray, marginTop: 2 },
});
