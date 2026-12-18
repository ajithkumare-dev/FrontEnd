import React from "react";

interface TablePaginationProps {
  startIndex: number;
  endIndex: number;
  totalEntries: number;
  currentPage: number;
  totalPages: number;
  onPrev: () => void;
  onNext: () => void;
}

const TablePagination: React.FC<TablePaginationProps> = ({
  startIndex,
  endIndex,
  totalEntries,
  currentPage,
  totalPages,
  onPrev,
  onNext,
}) => (
  <div className="pagination-card-pt">
    <span>
      Showing {startIndex + 1} to {Math.min(endIndex, totalEntries)} of {totalEntries}
    </span>

    <div className="pagination-buttons-pt">
      <button disabled={currentPage === 1} onClick={onPrev}>
        Prev
      </button>
      <span>
        Page {currentPage} / {totalPages || 1}
      </span>
      <button disabled={totalEntries === 0 || currentPage >= totalPages} onClick={onNext}>
        Next
      </button>
    </div>
  </div>
);

export default TablePagination;