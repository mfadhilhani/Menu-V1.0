"use client";
// Tombol kirim di Test Food dan Menu & Kalori memanggil guard(kirim): kalau ada kolom yang belum diisi, muncul konfirmasi dulu.
import { createContext, useContext } from "react";

export const SendGuard = createContext<(run: () => void) => void>((run) => run());
export const useSendGuard = () => useContext(SendGuard);
