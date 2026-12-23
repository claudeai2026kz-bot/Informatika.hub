/* Жәнібеков университетінің логотипі: мөлдір PNG, түнгі режимде ақшыл нұсқасы.
   Анимация: жұмсақ шығу, анда-санда әріптердің бойымен өтетін жарқыл, hover-де сәл үлкейеді. */
export default function UniLogo({ className = "", onDark = false }: { className?: string; onDark?: boolean }) {
  return (
    <span className={`uni-logo ${onDark ? "uni-logo-on-dark" : ""} ${className}`} title="Zhanibekov University">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="uni-logo-light" src="/brand/zhanibekov-logo-light.png" alt="Zhanibekov University" width={640} height={248} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="uni-logo-dark" src="/brand/zhanibekov-logo-dark.png" alt="" aria-hidden width={640} height={248} />
      <span className="uni-logo-shine" aria-hidden />
    </span>
  );
}
