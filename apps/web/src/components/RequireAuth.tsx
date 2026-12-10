import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useShop } from "../lib/context";
import { ErrorState, Loading } from "./Primitives";

export function RequireAuth({
  children,
  admin = false,
}: {
  children: ReactNode;
  admin?: boolean;
}) {
  const { me, ready, t } = useShop();
  const location = useLocation();
  if (!ready) return <Loading />;
  if (!me)
    return (
      <Navigate
        replace
        to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`}
      />
    );
  if (admin && !me.actor.admin)
    return (
      <div className="container">
        <ErrorState
          message={t(
            "Bạn không có quyền quản trị.",
            "You do not have admin access.",
          )}
        />
      </div>
    );
  return children;
}
