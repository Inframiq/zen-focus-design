import { motion } from "framer-motion";
import { useAuth } from "@/lib/auth-context";

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 5)  return { text: "Still night",    sub: "Rest is part of the practice." };
  if (hour < 12) return { text: "Good morning",   sub: "Your mind is clearest now." };
  if (hour < 17) return { text: "Good afternoon", sub: "Stay the course." };
  if (hour < 21) return { text: "Good evening",   sub: "What did you build today?" };
  return           { text: "Good night",           sub: "Reflect before you rest." };
};

const GreetingHeader = () => {
  const { text, sub } = getGreeting();
  const { user } = useAuth();

  // Derive display name: user_metadata.display_name > email prefix > fallback
  const displayName =
    (user?.user_metadata?.display_name as string) ||
    (user?.email?.split("@")[0] ?? "");

  // Capitalise first letter
  const name = displayName
    ? displayName.charAt(0).toUpperCase() + displayName.slice(1)
    : "There";

  return (
    <motion.div
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease: "easeOut" }}
      className="px-6 pt-14 pb-4"
    >
      <p className="text-xs font-medium tracking-widest uppercase text-muted-foreground font-body">
        {text}
      </p>
      <h1 className="font-display text-[2.6rem] leading-tight text-foreground mt-0.5">
        {name}
      </h1>
      <p className="text-sm text-muted-foreground mt-1 font-body">{sub}</p>
    </motion.div>
  );
};

export default GreetingHeader;
