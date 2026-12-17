
function Tbl({ head, rows }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} className={h.startsWith("€") ? "n" : ""}>
                {h.replace("€", "")}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>{rows}</tbody>
      </table>
    </div>
  );
}

export default Tbl;
