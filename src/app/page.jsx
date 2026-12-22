import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getAuthDestination } from "../lib/server-auth.js";

async function AuthRedirect() {
  const { destination } = await getAuthDestination();
  redirect(destination);
}

export default function App() {
  return (
    <Suspense fallback={null}>
      <AuthRedirect />
    </Suspense>
  );
}
