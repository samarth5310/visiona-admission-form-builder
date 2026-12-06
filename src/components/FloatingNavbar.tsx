import { motion } from 'framer-motion';
import NavbarItem, { NavbarItemType } from '@/components/NavbarItem';
import { useActiveTab } from '@/hooks/useActiveTab';

interface FloatingNavbarProps {
  role: 'admin' | 'student';
  items: NavbarItemType[];
  activeId: string;
  isDarkMode: boolean;
  onChange: (id: string) => void;
}

const FloatingNavbar = ({ role, items, activeId, isDarkMode, onChange }: FloatingNavbarProps) => {
  const { containerRef, setItemRef, bubbleX, bubbleVisible } = useActiveTab(
    activeId,
    items.map((item) => item.id)
  );

  return (
    <div className="fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 px-3 sm:px-6 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pointer-events-none">
      <div className="mx-auto max-w-3xl pointer-events-auto">
        <motion.nav
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}
          className={`relative mx-auto h-16 w-full rounded-full border border-outline-variant px-4 py-1.5 shadow-sheet overflow-hidden ${
            isDarkMode
              ? 'bg-surface-container'
              : 'bg-surface-container-lowest'
          }`}
        >
          <div
            className="relative h-full overflow-x-auto overflow-y-hidden scrollbar-hide"
            style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-x' }}
          >
            <div
              ref={containerRef}
              className="relative h-full flex items-center w-max min-w-full sm:w-full"
            >
              {bubbleVisible && (
                <motion.div
                  className="absolute top-1/2 -translate-y-1/2 z-0 w-10 h-10 rounded-full bg-primary-container/20 dark:bg-primary/20 border border-primary/30"
                  animate={{ x: bubbleX - 20 }}
                  transition={{ duration: 0.28, ease: [0.34, 1.56, 0.64, 1] }}
                />
              )}

              {items.map((item) => (
                <NavbarItem
                  key={item.id}
                  item={item}
                  isActive={item.id === activeId}
                  isDarkMode={isDarkMode}
                  role={role}
                  onClick={onChange}
                  setRef={(el) => setItemRef(item.id, el)}
                />
              ))}
            </div>
          </div>
        </motion.nav>
      </div>
    </div>
  );
};

export default FloatingNavbar;
