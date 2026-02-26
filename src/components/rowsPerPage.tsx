import React, { useState, useRef, useEffect } from "react";
import { ChevronDown } from "lucide-react";
import { createPortal } from "react-dom";

interface RowsPerPageDropdownProps {
  value: number | "all";
  options?: (number | "all")[];
  onChange: (value: number | "all") => void;
  totalRows?: number; // Add this to show actual count when 'all' is selected
  storageKey?: string;
}

const DEFAULT_STORAGE_KEY = "table_rows_per_page";

export default function RowsPerPageDropdown({
  value,
  options = [10, 50, 100, 200, 500, "all"],
  onChange,
  totalRows,
  storageKey = DEFAULT_STORAGE_KEY,
}: RowsPerPageDropdownProps) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{
    top: number;
    left: number;
    placeAbove: boolean;
  }>({
    top: 0,
    left: 0,
    placeAbove: false,
  });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        buttonRef.current &&
        !buttonRef.current.contains(event.target as Node) &&
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const toggleDropdown = () => {
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const dropdownHeight = options.length * 32 + 8;
      const spaceBelow = window.innerHeight - rect.bottom;
      const placeAbove = spaceBelow < dropdownHeight;

      setPosition({
        top: placeAbove
          ? rect.top - dropdownHeight - 4 + window.scrollY
          : rect.bottom + 4 + window.scrollY,
        left: rect.left + window.scrollX,
        placeAbove,
      });
    }
    setOpen((prev) => !prev);
  };

  const handleChange = (size: number | "all") => {
    try {
      localStorage.setItem(storageKey, String(size));
    } catch (error) {
      console.error("Failed to save rows per page to localStorage:", error);
    }

    onChange(size);
    setOpen(false);
  };

  const displayValue = value === "all" ? (totalRows ? `All` : "All") : value;

  return (
    <>
      <button
        ref={buttonRef}
        onClick={toggleDropdown}
        className="flex items-center justify-between gap-1 min-w-[52px] border border-grey-100 rounded-lg px-2.5 py-1 text-xs font-medium text-dark-200 bg-white hover:border-grey-200 hover:bg-white-150 transition-colors focus:outline-none"
      >
        {displayValue}
        <ChevronDown
          size={13}
          className={`text-grey-300 transition-transform duration-150 ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open &&
        createPortal(
          <div className="rg-grid">
            <div
              ref={dropdownRef}
              className="absolute z-[9999] bg-white border border-grey-100 rounded-xl shadow-xl overflow-hidden py-1"
              style={{
                top: `${position.top}px`,
                left: `${position.left}px`,
                minWidth: "72px",
              }}
            >
              {options.map((size) => (
                <div
                  key={size}
                  onClick={() => handleChange(size)}
                  className={`px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                    value === size
                      ? "bg-primary-100 text-primary-500"
                      : "text-dark-200 hover:bg-white-200"
                  }`}
                >
                  {size === "all" ? "All" : size}
                </div>
              ))}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
