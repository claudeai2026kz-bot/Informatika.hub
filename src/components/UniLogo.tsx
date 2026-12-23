/* Жәнібеков университетінің логотипі: ақ «пилюля» ішінде, кіру анимациясы,
   анда-санда өтетін жарқыл және тышқан апарғанда сәл көтерілу. */
export default function UniLogo({ className = "" }: { className?: string }) {
  return (
    <span className={`uni-logo ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/zhanibekov-university.png" alt="Zhanibekov University" width={900} height={364} />
    </span>
  );
}
