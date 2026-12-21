import { Children, isValidElement, type ReactElement, type ReactNode } from "react";

export function findElement<P>(node: ReactNode, type: string): ReactElement<P> | null {
  for (const child of Children.toArray(node)) {
    if (!isValidElement<P>(child)) continue;
    if (child.type === type) return child;
    const children =
      typeof child.type === "function" ? expand(child) : (child.props as { children?: ReactNode }).children;
    const found = findElement<P>(children, type);
    if (found !== null) return found;
  }
  return null;
}

function expand(element: ReactElement): ReactNode {
  const render = element.type as (props: unknown) => ReactNode;
  return render(element.props);
}
