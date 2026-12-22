"use client";

import { Eye, EyeSlash } from "@gravity-ui/icons";
import {
  Alert,
  Button,
  Card,
  FieldError,
  Form,
  Input,
  InputGroup,
  Label,
  Popover,
  Spinner,
  TextField,
} from "@heroui/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ThemeToggle } from "../../../components/theme-toggle";
import { useAppStore } from "../../zustand";

export default function LoginPage() {
  const router = useRouter();
  const setUser = useAppStore((state) => state.setUser);

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMessage("");

    const trimmedUsername = username.trim();
    if (trimmedUsername.length < 3 || password.length < 6) {
      setErrorMessage(
        "Username minimal 3 karakter dan kata sandi minimal 6 karakter.",
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          username: trimmedUsername,
          password,
        }),
      });

      const json = await res.json().catch(() => ({}));

      if (!res.ok) {
        const msg =
          json?.error?.message ||
          "Login gagal: periksa kembali username dan kata sandi.";
        setErrorMessage(msg);
        return;
      }

      const user = json?.data?.user;
      if (user) {
        setUser(user);
        if (user.role === "teacher") {
          router.push("/admin");
        } else {
          router.push("/student");
        }
        router.refresh();
      } else {
        setErrorMessage("Respons server tidak valid.");
      }
    } catch {
      setErrorMessage(
        "Tidak dapat terhubung ke server. Pastikan backend dan database berjalan.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col justify-between bg-background text-foreground px-4 py-6">
      <header className="flex justify-end max-w-6xl w-full mx-auto">
        <ThemeToggle />
      </header>

      <main className="flex-1 flex items-center justify-center py-8">
        <div className="w-full max-w-[420px] flex flex-col gap-4">
          <Card className="p-6 sm:p-8 shadow-surface">
            <Card.Header className="flex flex-col items-start gap-1.5 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="size-8 rounded-lg bg-accent text-accent-foreground flex items-center justify-center font-semibold text-sm">
                  C
                </div>
                <Card.Title className="text-xl font-semibold tracking-tight">
                  Cakrawala
                </Card.Title>
              </div>
              <Card.Description className="text-sm text-muted">
                Platform PKL SMK — masuk untuk melanjutkan
              </Card.Description>
            </Card.Header>

            <Card.Content>
              <Form onSubmit={handleSubmit} className="flex flex-col gap-4">
                {errorMessage ? (
                  <Alert status="danger">
                    <Alert.Indicator />
                    <Alert.Content>
                      <Alert.Description>{errorMessage}</Alert.Description>
                    </Alert.Content>
                  </Alert>
                ) : null}

                <TextField
                  name="username"
                  isRequired
                  minLength={3}
                  value={username}
                  onChange={setUsername}
                >
                  <Label>Username</Label>
                  <Input
                    placeholder="cth. sinta.maharani"
                    autoComplete="username"
                  />
                  <FieldError />
                </TextField>

                <TextField
                  name="password"
                  isRequired
                  minLength={6}
                  value={password}
                  onChange={setPassword}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Label>Kata Sandi</Label>
                    <Popover>
                      <Popover.Trigger className="text-xs text-accent hover:underline cursor-pointer">
                        Lupa kata sandi?
                      </Popover.Trigger>
                      <Popover.Content placement="top" className="max-w-xs">
                        <Popover.Dialog>
                          <Popover.Heading className="text-sm font-medium">
                            Reset Kata Sandi
                          </Popover.Heading>
                          <p className="text-xs text-muted mt-1">
                            Hubungi guru pembimbing atau admin sekolah untuk
                            mereset kata sandi akun Anda.
                          </p>
                        </Popover.Dialog>
                      </Popover.Content>
                    </Popover>
                  </div>
                  <InputGroup>
                    <InputGroup.Input
                      type={showPassword ? "text" : "password"}
                      placeholder="••••••••"
                      autoComplete="current-password"
                    />
                    <InputGroup.Suffix>
                      <Button
                        isIconOnly
                        size="sm"
                        variant="ghost"
                        type="button"
                        aria-label={
                          showPassword
                            ? "Sembunyikan kata sandi"
                            : "Tampilkan kata sandi"
                        }
                        onPress={() => setShowPassword((prev) => !prev)}
                      >
                        {showPassword ? (
                          <EyeSlash className="size-4 text-muted" />
                        ) : (
                          <Eye className="size-4 text-muted" />
                        )}
                      </Button>
                    </InputGroup.Suffix>
                  </InputGroup>
                  <FieldError />
                </TextField>

                <Button
                  type="submit"
                  variant="primary"
                  fullWidth
                  isDisabled={isSubmitting}
                  className="mt-1"
                >
                  {isSubmitting ? (
                    <>
                      <Spinner size="sm" color="current" />
                      <span>Memproses...</span>
                    </>
                  ) : (
                    "Masuk"
                  )}
                </Button>

                <p className="text-xs text-muted text-center pt-1">
                  Siswa diarahkan ke beranda grupnya · Guru ke dashboard admin.
                </p>
              </Form>
            </Card.Content>
          </Card>
        </div>
      </main>

      <footer className="text-center text-xs text-muted">
        Cakrawala E-PKL · SMK
      </footer>
    </div>
  );
}
