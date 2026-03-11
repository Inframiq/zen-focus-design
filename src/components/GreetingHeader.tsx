import { motion } from "framer-motion";

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 17) return "Good Afternoon";
  return "Good Evening";
};

const GreetingHeader = () => {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      className="px-6 pt-14 pb-2"
    >
      <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
        {getGreeting()}
      </p>
      <h1 className="text-3xl text-foreground mt-1">Bharath</h1>
    </motion.div>
  );
};

export default GreetingHeader;
