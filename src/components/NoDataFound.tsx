type NoDataProps = {
  message?: string;
  subMessage?: string;
  loading?: boolean;
  fullHeight?: boolean; // fill parent height
};

const NoDataFound = ({
  message = "No Data Found",
  subMessage,
  loading = false,
  fullHeight = true,
}: NoDataProps) => {
  return (
    <div
      className={`
                w-full flex flex-col items-center justify-center
                ${fullHeight ? "h-full min-h-[200px]" : "py-10"}
                text-center
            `}
    >
      {loading ? (
        <>
          <div className="w-8 h-8 border-3 border-gray-300 border-t-blue-600 rounded-full animate-spin mb-3" />
          <p className="text-sm text-gray-600 font-medium">Loading...</p>
        </>
      ) : (
        <>
          {/* Icon */}
          <div className="mb-3 text-gray-400">
            <svg
              className="w-10 h-10"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M9.75 9.75h.008v.008H9.75v-.008zm4.5 0h.008v.008h-.008v-.008zM9 15h6m6 0a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </div>

          {/* Message */}
          <p className="text-sm font-semibold text-gray-700">{message}</p>

          {subMessage && (
            <p className="text-xs text-gray-400 mt-1">{subMessage}</p>
          )}
        </>
      )}
    </div>
  );
};

export default NoDataFound;
