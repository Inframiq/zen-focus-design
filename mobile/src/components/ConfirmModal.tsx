import React from "react";
import { Modal, Text, TouchableOpacity, View } from "react-native";

interface ConfirmModalProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** In-app confirmation for actions that remove something or sign out. */
export default function ConfirmModal({ visible, title, message, confirmLabel, onConfirm, onCancel }: ConfirmModalProps) {
  const button = { flex: 1, paddingVertical: 13, borderRadius: 16, alignItems: "center" } as const;
  const label = { fontFamily: "HankenGrotesk_600SemiBold", fontSize: 14 } as const;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={{ flex: 1, justifyContent: "center", padding: 24, backgroundColor: "rgba(23,21,52,0.6)" }}>
        <View style={{ backgroundColor: "#F5F0E8", borderRadius: 28, padding: 24, borderWidth: 1, borderColor: "#E3DAD0" }}>
          <Text style={{ fontFamily: "Marcellus_400Regular", fontSize: 20, color: "#171534", textAlign: "center" }}>
            {title}
          </Text>
          <Text style={{ fontFamily: "HankenGrotesk_400Regular", fontSize: 13, color: "#6D6B80", textAlign: "center", lineHeight: 20, marginTop: 8, marginBottom: 20 }}>
            {message}
          </Text>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <TouchableOpacity onPress={onCancel} activeOpacity={0.8} style={{ ...button, backgroundColor: "#EAE3DA" }}>
              <Text style={{ ...label, color: "#6D6B80" }}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={onConfirm} activeOpacity={0.85} style={{ ...button, backgroundColor: "#EF4444" }}>
              <Text style={{ ...label, color: "white" }}>{confirmLabel}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}
