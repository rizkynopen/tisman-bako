import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "lenis/dist/lenis.css";
import "@/styles/index.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router-dom";
import { MotionConfig } from "motion/react";
import { ToastProvider } from "@/components/ui/Toast";
import { AuthProvider } from "@/context/AuthContext";
import { CartProvider } from "@/context/CartContext";
import { router } from "@/routes";

createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>
    {/* reducedMotion="user" → semua animasi Framer Motion menghormati setelan OS. */}
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <CartProvider>
          <ToastProvider>
            <RouterProvider router={router} />
          </ToastProvider>
        </CartProvider>
      </AuthProvider>
    </MotionConfig>
  </StrictMode>,
);
