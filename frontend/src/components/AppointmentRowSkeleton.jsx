function AppointmentRowSkeleton() {
  return (
    <div className="animate-pulse px-4 py-3">
      <div className="flex items-center justify-between">
        <div className="h-5 w-48 rounded bg-gray-200" />
        <div className="h-5 w-16 rounded-full bg-gray-200" />
      </div>
      <div className="mt-2 flex items-center justify-between">
        <div className="h-4 w-36 rounded bg-gray-200" />
        <div className="h-4 w-12 rounded bg-gray-200" />
      </div>
    </div>
  );
}

export default AppointmentRowSkeleton;
