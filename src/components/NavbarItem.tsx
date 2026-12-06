import React from 'react';
import { motion } from 'framer-motion';

export interface NavbarItemType {
  id: string;
  label: string;
  icon: React.ElementType;
  path?: string;
}

interface NavbarItemProps {
  item: NavbarItemType;
  isActive: boolean;
  isDarkMode: boolean;
  role: 'admin' | 'student';
  onClick: (id: string) => void;
  setRef: (el: HTMLButtonElement | null) => void;
}

const NavbarItem = ({ item, isActive, role, onClick, setRef }: NavbarItemProps) => {
  const Icon = item.icon;
  const isLogout = item.id === 'logout';

  return (
    <motion.button
      ref={setRef}
      type="button"
      onClick={() => onClick(item.id)}
      whileTap={{ scale: 0.96 }}
      transition={{ duration: 0.1, ease: 'easeOut' }}
      className={`relative z-10 h-full px-2 rounded-full flex flex-col items-center justify-center gap-1 ${
        role === 'admin'
          ? 'w-[78px] flex-shrink-0'
          : 'w-[82px] sm:flex-1 sm:min-w-0 flex-shrink-0'
      }`}
    >
      <Icon
        className={`w-5 h-5 transition-colors duration-100 ${
          isLogout
            ? 'text-destructive'
            : isActive
              ? 'text-primary'
              : 'text-on-surface-variant'
        }`}
      />
      <span
        className={`text-[11px] leading-none whitespace-nowrap w-full text-center overflow-hidden text-ellipsis transition-colors duration-100 ${
          isLogout
            ? 'text-destructive font-bold'
            : isActive
              ? 'text-primary font-bold'
              : 'text-on-surface-variant font-normal'
        }`}
      >
        {item.label}
      </span>
    </motion.button>
  );
};

export default NavbarItem;
