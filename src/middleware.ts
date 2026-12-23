import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PROTECTED_PREFIXES = ["/staf", "/runner", "/manajer"];

export function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Lewati rute internal Next.js, API, dan file statis
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname === "/favicon.ico" ||
    /\.[a-zA-Z0-9]+$/.test(pathname)
  ) {
    return NextResponse.next();
  }

  const role = request.cookies.get("user-role")?.value;
  const store = request.cookies.get("user-store-id")?.value || "";

  const isProtected = PROTECTED_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(p + "/")
  );

  if (isProtected && !role) {
    const url = new URL("/login", request.url);
    url.searchParams.set("redirect", pathname);
    return NextResponse.redirect(url);
  }

  const home =
    role === "manager" ? "/manajer" : role === "staff" ? `/staf/${store}` : `/runner/${store}`;

  if (pathname === "/login" && role) {
    return NextResponse.redirect(new URL(home, request.url));
  }

  // Pembatasan role di sisi server (NFR-04)
  if (role && isProtected) {
    if (pathname === "/manajer" || pathname.startsWith("/manajer/")) {
      if (role !== "manager") return NextResponse.redirect(new URL(home, request.url));
    }
    if (pathname === "/staf" || pathname.startsWith("/staf/")) {
      if (role !== "staff" && role !== "manager") {
        return NextResponse.redirect(new URL(home, request.url));
      }
    }
    if (pathname === "/runner" || pathname.startsWith("/runner/")) {
      if (role !== "runner" && role !== "manager") {
        return NextResponse.redirect(new URL(home, request.url));
      }
    }
  }

  // Staf dan runner hanya boleh mengakses gerainya sendiri
  if (role === "staff" || role === "runner") {
    const parts = pathname.split("/").filter(Boolean);
    const base = parts[0];
    const accessedStore = parts[1];
    if ((base === "staf" || base === "runner") && accessedStore && accessedStore !== store) {
      return NextResponse.redirect(new URL(`/${base}/${store}`, request.url));
    }
  }

  return NextResponse.next();
}
