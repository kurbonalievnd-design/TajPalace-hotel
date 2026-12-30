// The "chorkhona": the stepped skylight of a Pamiri house, squares turned one inside another.
export function Chorkhona({ className = 'chorkhona' }: { className?: string }) {
  const colors = ['#8e1f3a', '#fbfaf7', '#c8a45d', '#14306b', '#8e1f3a', '#c8a45d'];
  return (
    <svg className={className} viewBox="-100 -100 200 200" aria-hidden="true">
      {colors.map((color, i) => {
        const half = 98 / Math.SQRT2 ** i;
        return <rect key={i} x={-half} y={-half} width={half * 2} height={half * 2} fill={color}
          transform={`rotate(${(i % 2) * 45})`} />;
      })}
    </svg>
  );
}
