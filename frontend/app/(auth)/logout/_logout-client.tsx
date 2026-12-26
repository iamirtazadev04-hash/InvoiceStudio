"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Heading } from "../../../components/auth/AuthUi";
import styles from "../../../components/auth/Auth.module.css";
import { logoutAuthUser } from "../../../lib/auth/auth-api";

export default function LogoutPageClient() {
  useEffect(() => {
    void logoutAuthUser();
  }, []);

  return (
    <>
      <Heading title="You’re signed out">
        You’ve left Invoice XD. Your next invoice will be ready when you are.
      </Heading>
      <div className={styles.form}>
        <Link className={styles.submit} href="/login">Sign in again</Link>
        <Link className={styles.secondary} href="/">Return to Invoice XD</Link>
      </div>
    </>
  );
}
