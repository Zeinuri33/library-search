'use client'

import { useState, useEffect } from "react";
import {
  MagnifyingGlassIcon,
  BookOpenIcon,
  DocumentTextIcon,
  PhotoIcon,
  AcademicCapIcon,
  BuildingLibraryIcon,
  NewspaperIcon, // ✅ ICON JURNAL (GANTI)
} from "@heroicons/react/24/outline";

export default function Menu({ value = "all", onChange }) {
  const [active, setActive] = useState(value);

  // ✅ sinkron dengan parent (Results.jsx)
  useEffect(() => {
    setActive(value);
  }, [value]);

  const handleClick = (key) => {
    setActive(key);
    onChange?.(key);
  };

  const items = [
    { key: "all", label: "Semua", icon: MagnifyingGlassIcon },
    { key: "article", label: "Ensiklopedia", icon: NewspaperIcon },
    { key: "book", label: "Buku", icon: BookOpenIcon },
    { key: "journal", label: "Artikel Ilmiah", icon: DocumentTextIcon }, // ✅ FIX
    { key: "ibrahimy", label: "Jurnal Ibrahimy", icon: BuildingLibraryIcon }, // ✅ FIX
    // { key: "image", label: "Gambar", icon: PhotoIcon },
  ];

  return (
    <div className="mx-auto max-w-5xl px-6">
      <div className="border-b border-gray-200 dark:border-gray-700">
        <nav className="flex gap-6 overflow-x-auto scrollbar-hide">
          {items.map((menu) => {
            const Icon = menu.icon;
            const isActive = active === menu.key;

            return (
              <button
                key={menu.key}
                onClick={() => handleClick(menu.key)}
                className={`flex items-center gap-1.5 py-3 text-sm whitespace-nowrap
                  border-b-2 transition
                  ${
                    isActive
                      ? "border-sky-500 text-sky-500 font-bold"
                      : "border-transparent text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200"
                  }
                `}
              >
                <Icon className="w-4 h-4" />
                {menu.label}
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
