import { LoadingState } from "@/components/common/state-view";

export default function AppLoading() {
  return (
    <div className="mx-auto max-w-5xl py-10">
      <LoadingState />
    </div>
  );
}
