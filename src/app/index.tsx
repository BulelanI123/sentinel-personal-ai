
import { useState } from "react";
import {
  KeyboardAvoidingView, Platform,
  Pressable,
  ScrollView, StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";

const API_URL = "https://sentinel-personal-ai.onrender.com/api/chat";

const modes = [
  { name: "Observer", description: "Monitors and makes suggestions." },
  { name: "Co-pilot", description: "Prepares actions for your approval." },
  { name: "Autopilot", description: "Runs tasks you have authorised." },
];

type Message = {
  role: "user" | "ai";
  text: string;
};

export default function HomeScreen() {
  const [activeMode, setActiveMode] = useState("Co-pilot");
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const [messages, setMessages] = useState<Message[]>([
    {
      role: "ai",
      text: "Hello. I'm SENTINEL, your personal AI assistant. What can I help you organise today?"
    }
  ]);

  async function sendMessage() {
    const userMessage = message.trim();

    if (!userMessage || isLoading) return;

    setMessages(previous => [
      ...previous,
      { role: "user", text: userMessage }
    ]);

    setMessage("");
    setIsLoading(true);

    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          message: userMessage
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "AI request failed.");
      }

      setMessages(previous => [
        ...previous,
        {
          role: "ai",
          text: data.reply || "I couldn't generate a response."
        }
      ]);

    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Could not connect to SENTINEL.";

      setMessages(previous => [
        ...previous,
        {
          role: "ai",
          text: `Connection error: ${errorMessage}`
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <StatusBar barStyle="light-content" />

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.logo}>SENTINEL</Text>
        <Text style={styles.subtitle}>PERSONAL AI</Text>

        <View style={styles.hero}>
          <Text style={styles.eyebrow}>YOUR PERSONAL INTELLIGENCE</Text>
          <Text style={styles.heading}>Your life, organised.</Text>
          <Text style={styles.description}>
            One intelligent assistant for your everyday digital life.
          </Text>

          <View style={styles.status}>
            <View style={styles.dot} />
            <Text style={styles.statusText}>SYSTEM ONLINE</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>AUTONOMY CONTROL</Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Operating mode</Text>

          {modes.map(mode => (
            <Pressable
              key={mode.name}
              onPress={() => setActiveMode(mode.name)}
              style={[
                styles.modeButton,
                activeMode === mode.name && styles.modeSelected
              ]}
            >
              <View style={styles.modeHeader}>
                <Text style={styles.modeName}>{mode.name}</Text>

                {activeMode === mode.name &&
                  <Text style={styles.active}>ACTIVE</Text>}
              </View>

              <Text style={styles.cardDescription}>
                {mode.description}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.sectionTitle}>YOUR DAY</Text>

        <View style={styles.grid}>
          {[
            ["Messages", "Stay connected"],
            ["Schedule", "Manage events"],
            ["Reminders", "Never forget"],
            ["Music", "Your soundtrack"]
          ].map(([title, description]) => (
            <View style={styles.smallCard} key={title}>
              <Text style={styles.cardTitle}>{title}</Text>
              <Text style={styles.cardDescription}>{description}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>SENTINEL AI ASSISTANT</Text>

        <View style={styles.chatCard}>
          <View style={styles.chatHeader}>
            <View>
              <Text style={styles.cardTitle}>Talk to SENTINEL</Text>
              <Text style={styles.cardDescription}>
                Your personal assistant
              </Text>
            </View>

            <Text style={styles.active}>
              {isLoading ? "THINKING..." : "ONLINE"}
            </Text>
          </View>

          {messages.map((item, index) => (
            <View
              key={index}
              style={[
                styles.messageBubble,
                item.role === "user"
                  ? styles.userBubble
                  : styles.aiBubble
              ]}
            >
              <Text style={styles.messageRole}>
                {item.role === "user" ? "YOU" : "SENTINEL"}
              </Text>

              <Text style={styles.messageText}>{item.text}</Text>
            </View>
          ))}

          {isLoading && (
            <Text style={styles.loadingText}>
              SENTINEL IS PROCESSING YOUR REQUEST...
            </Text>
          )}

          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              placeholder="Ask SENTINEL anything..."
              placeholderTextColor="#778198"
              value={message}
              onChangeText={setMessage}
              onSubmitEditing={sendMessage}
              returnKeyType="send"
              editable={!isLoading}
            />

            <Pressable
              style={[
                styles.sendButton,
                isLoading && styles.sendDisabled
              ]}
              onPress={sendMessage}
              disabled={isLoading || !message.trim()}
            >
              <Text style={styles.sendText}>
                {isLoading ? "..." : "SEND"}
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>SENTINEL PERSONAL AI</Text>
          <Text style={styles.footerText}>
            INTELLIGENCE THAT WORKS WITH YOU.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#080B14" },
  content: { padding: 24, paddingTop: 55, paddingBottom: 50 },
  logo: { color: "#FFFFFF", fontSize: 25, fontWeight: "900", letterSpacing: 5 },
  subtitle: { color: "#8B7CFF", fontSize: 10, letterSpacing: 4, marginTop: 5, marginBottom: 35 },
  hero: { backgroundColor: "#151B2C", borderColor: "#34305E", borderWidth: 1, borderRadius: 20, padding: 24, marginBottom: 32 },
  eyebrow: { color: "#A99AFF", fontSize: 10, letterSpacing: 2 },
  heading: { color: "#FFFFFF", fontSize: 30, fontWeight: "800", marginTop: 18 },
  description: { color: "#A5AEC2", fontSize: 14, lineHeight: 22, marginTop: 10 },
  status: { flexDirection: "row", alignItems: "center", marginTop: 25 },
  dot: { width: 8, height: 8, borderRadius: 5, backgroundColor: "#45E0A5", marginRight: 9 },
  statusText: { color: "#45E0A5", fontSize: 10, letterSpacing: 2 },
  sectionTitle: { color: "#8993AB", fontSize: 11, letterSpacing: 2, marginBottom: 14, marginTop: 8 },
  card: { backgroundColor: "#111827", borderColor: "#29334A", borderWidth: 1, borderRadius: 16, padding: 20, marginBottom: 30 },
  cardTitle: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
  cardDescription: { color: "#8994AA", fontSize: 12, lineHeight: 19, marginTop: 8 },
  modeButton: { backgroundColor: "#171F30", borderColor: "#29334A", borderWidth: 1, borderRadius: 12, padding: 15, marginTop: 12 },
  modeSelected: { borderColor: "#987CFF", backgroundColor: "#24203D" },
  modeHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  modeName: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },
  active: { color: "#45E0A5", fontSize: 10, letterSpacing: 2 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginBottom: 30 },
  smallCard: { backgroundColor: "#111827", borderColor: "#29334A", borderWidth: 1, borderRadius: 14, padding: 18, width: "48%", minHeight: 105, flexGrow: 1 },
  chatCard: { backgroundColor: "#111827", borderColor: "#29334A", borderWidth: 1, borderRadius: 16, padding: 18, marginBottom: 25 },
  chatHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 18 },
  messageBubble: { borderRadius: 12, padding: 14, marginBottom: 12, maxWidth: "92%" },
  aiBubble: { backgroundColor: "#1A2335", alignSelf: "flex-start" },
  userBubble: { backgroundColor: "#302852", alignSelf: "flex-end" },
  messageRole: { color: "#A99AFF", fontSize: 9, letterSpacing: 2, marginBottom: 6 },
  messageText: { color: "#E6E9F2", fontSize: 13, lineHeight: 20 },
  loadingText: { color: "#A99AFF", fontSize: 10, letterSpacing: 1, marginBottom: 12 },
  inputRow: { flexDirection: "row", gap: 8, marginTop: 10 },
  input: { flex: 1, backgroundColor: "#080B14", borderWidth: 1, borderColor: "#343D54", borderRadius: 10, paddingHorizontal: 12, color: "#FFFFFF", minHeight: 46 },
  sendButton: { backgroundColor: "#7862D8", borderRadius: 10, justifyContent: "center", paddingHorizontal: 16 },
  sendDisabled: { opacity: 0.5 },
  sendText: { color: "#FFFFFF", fontSize: 11, fontWeight: "800", letterSpacing: 1 },
  footer: { marginTop: 25, alignItems: "center", gap: 8 },
  footerText: { color: "#657089", fontSize: 9, letterSpacing: 2 },
});
