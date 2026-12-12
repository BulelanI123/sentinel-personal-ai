
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";

const API_URL = "https://sentinel-personal-ai.onrender.com/api/chat";
const STORAGE_KEY = "@sentinel/reminders";

const modes = [
  { name: "Observer", description: "Monitors and makes suggestions." },
  { name: "Co-pilot", description: "Prepares actions for your approval." },
  { name: "Autopilot", description: "Runs tasks you have authorised." },
];

type Message = {
  role: "user" | "ai";
  text: string;
};

type Priority = "Low" | "Medium" | "High";

type Reminder = {
  id: string;
  title: string;
  dueDate: string | null;
  priority: Priority;
  completed: boolean;
};

function isReminder(value: unknown): value is Reminder {
  if (typeof value !== "object" || value === null) return false;

  const item = value as Record<string, unknown>;

  return (
    typeof item.id === "string" &&
    typeof item.title === "string" &&
    (typeof item.dueDate === "string" || item.dueDate === null) &&
    ["Low", "Medium", "High"].includes(String(item.priority)) &&
    typeof item.completed === "boolean"
  );
}

function isValidDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const date = new Date(year, month - 1, day);

  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

function formatDueDate(value: string): string {
  const date = new Date(`${value}T00:00:00`);

  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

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

  // Reminder state
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [remindersLoaded, setRemindersLoaded] = useState(false);

  const [reminderTitle, setReminderTitle] = useState("");
  const [reminderDate, setReminderDate] = useState("");
  const [reminderPriority, setReminderPriority] = useState<Priority>("Medium");

  const [reminderError, setReminderError] = useState("");
  const [storageError, setStorageError] = useState("");

  const activeReminderCount = reminders.filter(
    item => !item.completed
  ).length;

  const completedReminderCount = reminders.filter(
    item => item.completed
  ).length;

  // Load saved reminders when SENTINEL starts.
  useEffect(() => {
    let isMounted = true;

    async function loadReminders() {
      try {
        const saved = await AsyncStorage.getItem(STORAGE_KEY);

        if (saved) {
          const parsed: unknown = JSON.parse(saved);

          if (Array.isArray(parsed) && isMounted) {
            setReminders(parsed.filter(isReminder));
          }
        }
      } catch {
        if (isMounted) {
          setStorageError("Could not load saved reminders.");
        }
      } finally {
        if (isMounted) {
          setRemindersLoaded(true);
        }
      }
    }

    void loadReminders();

    return () => {
      isMounted = false;
    };
  }, []);

  // Save reminders whenever the list changes.
  useEffect(() => {
    if (!remindersLoaded) return;

    let isMounted = true;

    async function saveReminders() {
      try {
        await AsyncStorage.setItem(
          STORAGE_KEY,
          JSON.stringify(reminders)
        );

        if (isMounted) {
          setStorageError("");
        }
      } catch {
        if (isMounted) {
          setStorageError("Could not save reminders. Check your storage.");
        }
      }
    }

    void saveReminders();

    return () => {
      isMounted = false;
    };
  }, [reminders, remindersLoaded]);

  function addReminder() {
    const title = reminderTitle.trim();
    const dueDate = reminderDate.trim();

    if (!title) {
      setReminderError("Please enter a task description.");
      return;
    }

    if (dueDate && !isValidDate(dueDate)) {
      setReminderError("Enter a valid date using YYYY-MM-DD.");
      return;
    }

    const newReminder: Reminder = {
      id: `${Date.now()}`,
      title,
      dueDate: dueDate || null,
      priority: reminderPriority,
      completed: false
    };

    setReminders(previous => [newReminder, ...previous]);

    setReminderTitle("");
    setReminderDate("");
    setReminderPriority("Medium");
    setReminderError("");
  }

  function toggleReminder(id: string) {
    setReminders(previous =>
      previous.map(item =>
        item.id === id
          ? { ...item, completed: !item.completed }
          : item
      )
    );
  }

  function deleteReminder(id: string) {
    setReminders(previous =>
      previous.filter(item => item.id !== id)
    );
  }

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
          message: userMessage,
          reminders: reminders.map(item => ({
            title: item.title,
            dueDate: item.dueDate,
            priority: item.priority,
            completed: item.completed
          }))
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

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.logo}>SENTINEL</Text>
        <Text style={styles.subtitle}>PERSONAL AI</Text>

        {/* HERO */}
        <View style={styles.hero}>
          <Text style={styles.eyebrow}>
            YOUR PERSONAL INTELLIGENCE
          </Text>

          <Text style={styles.heading}>
            Your life, organised.
          </Text>

          <Text style={styles.description}>
            One intelligent assistant for your everyday digital life.
          </Text>

          <View style={styles.status}>
            <View style={styles.dot} />
            <Text style={styles.statusText}>SYSTEM ONLINE</Text>
          </View>
        </View>

        {/* AUTONOMY CONTROL */}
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

                {activeMode === mode.name && (
                  <Text style={styles.active}>ACTIVE</Text>
                )}
              </View>

              <Text style={styles.cardDescription}>
                {mode.description}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* YOUR DAY */}
        <Text style={styles.sectionTitle}>YOUR DAY</Text>

        <View style={styles.grid}>
          {[
            ["Messages", "Stay connected"],
            ["Schedule", "Manage events"],
            [
              "Reminders",
              remindersLoaded
                ? `${activeReminderCount} active tasks`
                : "Loading reminders..."
            ],
            ["Music", "Your soundtrack"]
          ].map(([title, description]) => (
            <View style={styles.smallCard} key={title}>
              <Text style={styles.cardTitle}>{title}</Text>
              <Text style={styles.cardDescription}>{description}</Text>
            </View>
          ))}
        </View>

        {/* REMINDERS */}
        <Text style={styles.sectionTitle}>SENTINEL REMINDERS</Text>

        <View style={styles.reminderCard}>
          <View style={styles.reminderHeader}>
            <View>
              <Text style={styles.cardTitle}>Your tasks</Text>
              <Text style={styles.cardDescription}>
                Keep track of what matters.
              </Text>
            </View>

            <View style={styles.taskCount}>
              <Text style={styles.taskCountNumber}>
                {activeReminderCount}
              </Text>
              <Text style={styles.taskCountLabel}>ACTIVE</Text>
            </View>
          </View>

          {!remindersLoaded && (
            <Text style={styles.emptyText}>
              Loading your saved reminders...
            </Text>
          )}

          {remindersLoaded && (
            <>
              <Text style={styles.fieldLabel}>TASK DESCRIPTION</Text>

              <TextInput
                style={styles.reminderInput}
                placeholder="What do you need to do?"
                placeholderTextColor="#778198"
                value={reminderTitle}
                onChangeText={setReminderTitle}
                returnKeyType="next"
                maxLength={140}
              />

              <Text style={styles.fieldLabel}>DUE DATE (OPTIONAL)</Text>

              <TextInput
                style={styles.reminderInput}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#778198"
                value={reminderDate}
                onChangeText={setReminderDate}
                returnKeyType="done"
                onSubmitEditing={addReminder}
              />

              <Text style={styles.fieldLabel}>PRIORITY</Text>

              <View style={styles.priorityRow}>
                {(["Low", "Medium", "High"] as Priority[]).map(priority => (
                  <Pressable
                    key={priority}
                    onPress={() => setReminderPriority(priority)}
                    style={[
                      styles.priorityOption,
                      reminderPriority === priority &&
                        styles.priorityOptionSelected
                    ]}
                  >
                    <Text
                      style={[
                        styles.priorityText,
                        reminderPriority === priority &&
                          styles.priorityTextSelected
                      ]}
                    >
                      {priority}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {reminderError !== "" && (
                <Text style={styles.errorText}>{reminderError}</Text>
              )}

              <Pressable
                style={[
                  styles.addButton,
                  !reminderTitle.trim() && styles.sendDisabled
                ]}
                onPress={addReminder}
              >
                <Text style={styles.sendText}>+ ADD REMINDER</Text>
              </Pressable>

              {storageError !== "" && (
                <Text style={styles.errorText}>{storageError}</Text>
              )}

              <View style={styles.taskListHeader}>
                <Text style={styles.cardTitle}>Your reminder list</Text>
                <Text style={styles.cardDescription}>
                  {completedReminderCount} completed
                </Text>
              </View>

              {reminders.length === 0 ? (
                <Text style={styles.emptyText}>
                  No reminders yet. Add your first task above.
                </Text>
              ) : (
                reminders.map(item => (
                  <View key={item.id} style={styles.reminderItem}>
                    <View style={styles.reminderItemContent}>
                      <Text
                        style={[
                          styles.reminderTitle,
                          item.completed && styles.reminderTitleDone
                        ]}
                      >
                        {item.title}
                      </Text>

                      <View style={styles.reminderMetadata}>
                        <Text
                          style={[
                            styles.priorityBadge,
                            item.priority === "High" && styles.highPriority,
                            item.priority === "Medium" && styles.mediumPriority,
                            item.priority === "Low" && styles.lowPriority
                          ]}
                        >
                          {item.priority.toUpperCase()}
                        </Text>

                        {item.dueDate && (
                          <Text style={styles.dueDate}>
                            DUE {formatDueDate(item.dueDate)}
                          </Text>
                        )}

                        {item.completed && (
                          <Text style={styles.completedLabel}>
                            COMPLETED
                          </Text>
                        )}
                      </View>

                      <View style={styles.reminderActions}>
                        <Pressable
                          onPress={() => toggleReminder(item.id)}
                          style={styles.completeButton}
                        >
                          <Text style={styles.completeButtonText}>
                            {item.completed ? "UNDO" : "COMPLETE"}
                          </Text>
                        </Pressable>

                        <Pressable
                          onPress={() => deleteReminder(item.id)}
                          style={styles.deleteButton}
                        >
                          <Text style={styles.deleteButtonText}>
                            DELETE
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  </View>
                ))
              )}
            </>
          )}
        </View>

        {/* AI ASSISTANT */}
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

        {/* FOOTER */}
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
  container: {
    flex: 1,
    backgroundColor: "#080B14"
  },
  content: {
    padding: 24,
    paddingTop: 55,
    paddingBottom: 50
  },
  logo: {
    color: "#FFFFFF",
    fontSize: 25,
    fontWeight: "900",
    letterSpacing: 5
  },
  subtitle: {
    color: "#8B7CFF",
    fontSize: 10,
    letterSpacing: 4,
    marginTop: 5,
    marginBottom: 35
  },
  hero: {
    backgroundColor: "#151B2C",
    borderColor: "#34305E",
    borderWidth: 1,
    borderRadius: 20,
    padding: 24,
    marginBottom: 32
  },
  eyebrow: {
    color: "#A99AFF",
    fontSize: 10,
    letterSpacing: 2
  },
  heading: {
    color: "#FFFFFF",
    fontSize: 30,
    fontWeight: "800",
    marginTop: 18
  },
  description: {
    color: "#A5AEC2",
    fontSize: 14,
    lineHeight: 22,
    marginTop: 10
  },
  status: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 25
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 5,
    backgroundColor: "#45E0A5",
    marginRight: 9
  },
  statusText: {
    color: "#45E0A5",
    fontSize: 10,
    letterSpacing: 2
  },
  sectionTitle: {
    color: "#8993AB",
    fontSize: 11,
    letterSpacing: 2,
    marginBottom: 14,
    marginTop: 8
  },
  card: {
    backgroundColor: "#111827",
    borderColor: "#29334A",
    borderWidth: 1,
    borderRadius: 16,
    padding: 20,
    marginBottom: 30
  },
  cardTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700"
  },
  cardDescription: {
    color: "#8994AA",
    fontSize: 12,
    lineHeight: 19,
    marginTop: 8
  },
  modeButton: {
    backgroundColor: "#171F30",
    borderColor: "#29334A",
    borderWidth: 1,
    borderRadius: 12,
    padding: 15,
    marginTop: 12
  },
  modeSelected: {
    borderColor: "#987CFF",
    backgroundColor: "#24203D"
  },
  modeHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center"
  },
  modeName: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700"
  },
  active: {
    color: "#45E0A5",
    fontSize: 10,
    letterSpacing: 2
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 30
  },
  smallCard: {
    backgroundColor: "#111827",
    borderColor: "#29334A",
    borderWidth: 1,
    borderRadius: 14,
    padding: 18,
    width: "48%",
    minHeight: 105,
    flexGrow: 1
  },
  reminderCard: {
    backgroundColor: "#111827",
    borderColor: "#29334A",
    borderWidth: 1,
    borderRadius: 16,
    padding: 18,
    marginBottom: 30
  },
  reminderHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 22
  },
  taskCount: {
    backgroundColor: "#24203D",
    borderColor: "#51427F",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 15,
    paddingVertical: 9,
    alignItems: "center"
  },
  taskCountNumber: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "800"
  },
  taskCountLabel: {
    color: "#A99AFF",
    fontSize: 8,
    letterSpacing: 1
  },
  fieldLabel: {
    color: "#A99AFF",
    fontSize: 9,
    letterSpacing: 1.5,
    marginBottom: 8,
    marginTop: 15
  },
  reminderInput: {
    backgroundColor: "#080B14",
    borderWidth: 1,
    borderColor: "#343D54",
    borderRadius: 10,
    paddingHorizontal: 13,
    color: "#FFFFFF",
    minHeight: 46,
    fontSize: 13
  },
  priorityRow: {
    flexDirection: "row",
    gap: 9
  },
  priorityOption: {
    flex: 1,
    backgroundColor: "#171F30",
    borderColor: "#29334A",
    borderWidth: 1,
    borderRadius: 9,
    paddingVertical: 12,
    alignItems: "center"
  },
  priorityOptionSelected: {
    backgroundColor: "#302852",
    borderColor: "#987CFF"
  },
  priorityText: {
    color: "#8994AA",
    fontSize: 12,
    fontWeight: "600"
  },
  priorityTextSelected: {
    color: "#FFFFFF"
  },
  addButton: {
    backgroundColor: "#7862D8",
    borderRadius: 10,
    minHeight: 47,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 18
  },
  errorText: {
    color: "#FF8585",
    fontSize: 11,
    marginTop: 10
  },
  taskListHeader: {
    borderTopWidth: 1,
    borderTopColor: "#29334A",
    paddingTop: 20,
    marginTop: 25,
    marginBottom: 5,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap"
  },
  emptyText: {
    color: "#8994AA",
    fontSize: 12,
    lineHeight: 20,
    marginTop: 15
  },
  reminderItem: {
    backgroundColor: "#171F30",
    borderColor: "#29334A",
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    marginTop: 12
  },
  reminderItemContent: {
    gap: 10
  },
  reminderTitle: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 20
  },
  reminderTitleDone: {
    color: "#8994AA",
    textDecorationLine: "line-through"
  },
  reminderMetadata: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 10
  },
  priorityBadge: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1
  },
  highPriority: {
    color: "#FF8585"
  },
  mediumPriority: {
    color: "#EFC477"
  },
  lowPriority: {
    color: "#66D9B0"
  },
  dueDate: {
    color: "#8994AA",
    fontSize: 9,
    letterSpacing: 0.5
  },
  completedLabel: {
    color: "#45E0A5",
    fontSize: 9,
    letterSpacing: 0.5
  },
  reminderActions: {
    flexDirection: "row",
    gap: 9,
    marginTop: 3
  },
  completeButton: {
    backgroundColor: "#24203D",
    borderWidth: 1,
    borderColor: "#51427F",
    borderRadius: 8,
    paddingVertical: 9,
    paddingHorizontal: 13
  },
  completeButtonText: {
    color: "#B5A6FF",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.8
  },
  deleteButton: {
    backgroundColor: "#301C27",
    borderWidth: 1,
    borderColor: "#633342",
    borderRadius: 8,
    paddingVertical: 9,
    paddingHorizontal: 13
  },
  deleteButtonText: {
    color: "#FF9292",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.8
  },
  chatCard: {
    backgroundColor: "#111827",
    borderColor: "#29334A",
    borderWidth: 1,
    borderRadius: 16,
    padding: 18,
    marginBottom: 25
  },
  chatHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18
  },
  messageBubble: {
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    maxWidth: "92%"
  },
  aiBubble: {
    backgroundColor: "#1A2335",
    alignSelf: "flex-start"
  },
  userBubble: {
    backgroundColor: "#302852",
    alignSelf: "flex-end"
  },
  messageRole: {
    color: "#A99AFF",
    fontSize: 9,
    letterSpacing: 2,
    marginBottom: 6
  },
  messageText: {
    color: "#E6E9F2",
    fontSize: 13,
    lineHeight: 20
  },
  loadingText: {
    color: "#A99AFF",
    fontSize: 10,
    letterSpacing: 1,
    marginBottom: 12
  },
  inputRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 10
  },
  input: {
    flex: 1,
    backgroundColor: "#080B14",
    borderWidth: 1,
    borderColor: "#343D54",
    borderRadius: 10,
    paddingHorizontal: 12,
    color: "#FFFFFF",
    minHeight: 46
  },
  sendButton: {
    backgroundColor: "#7862D8",
    borderRadius: 10,
    justifyContent: "center",
    paddingHorizontal: 16
  },
  sendDisabled: {
    opacity: 0.5
  },
  sendText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1
  },
  footer: {
    marginTop: 25,
    alignItems: "center",
    gap: 8
  },
  footerText: {
    color: "#657089",
    fontSize: 9,
    letterSpacing: 2
  }
});
