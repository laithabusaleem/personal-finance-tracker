export { default } from "next-auth/middleware";

export const config = {
  matcher: ["/", "/accounts/:path*", "/transactions/:path*", "/budgets/:path*", "/import/:path*", "/recurring/:path*"],
};
