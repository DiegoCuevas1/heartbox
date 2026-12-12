export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-[510px] px-4 py-8 sm:py-14">
      <section className="hb-card p-6 sm:p-9">{children}</section>
    </div>
  );
}
