import React, { useEffect, useState } from "react";
import axios from "axios";
import { Doughnut, Bar } from "react-chartjs-2";
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement,
} from "chart.js";
import "./FrontPage.css";

ChartJS.register(
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement
);

const FrontPage = () => {
  const [entities, setEntities] = useState([]);
  const [filteredEntities, setFilteredEntities] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState("");
  const [selectedEntity, setSelectedEntity] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(6);
  const [loading, setLoading] = useState(false);
  const [loadingAll, setLoadingAll] = useState(false);
  const [stats, setStats] = useState({
    total: 0,
    evaluated: 0,
    averageScore: 0,
  });

  useEffect(() => {
    fetchEntities();
  }, []);

  useEffect(() => {
    handleFilter();
    calculateStats();
  }, [searchTerm, filterType, entities]);

  const calculateStats = () => {
    const total = entities.length;
    const evaluated = entities.filter(
      (e) => e.score !== undefined && e.score !== null
    ).length;
    const scores = entities
      .map((e) => e.score ?? getChartData(e)?.score ?? 0)
      .filter((s) => s > 0);
    const averageScore =
      scores.length > 0
        ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1)
        : 0;

    setStats({ total, evaluated, averageScore });
  };

  const fetchEntities = async () => {
    try {
      const response = await axios.get("http://localhost:3000/GetAll");
      setEntities(response.data.data);
      setFilteredEntities(response.data.data);
    } catch (error) {
      console.error("Error fetching data:", error);
    }
  };
  
  // 1. ADDED HELPER FUNCTION
  const getScoreColor = (score) => {
    if (score === null || score === undefined) return "#e5e7eb"; // Neutral default color
    if (score < 40) return "#ef4444"; // Red for low risk
    if (score < 70) return "#f59e0b"; // Amber for medium risk
    return "#10b981"; // Green for high risk
  };

  const convertToScore = (value) => {
    if (typeof value === "number") return value;
    switch (value?.toLowerCase()) {
      case "low":
        return 30;
      case "medium":
        return 60;
      case "high":
        return 90;
      default:
        return 0;
    }
  };

  // 2. MODIFIED getChartData
  const getChartData = (entity) => {
    if (!entity || !entity.factors) return null;

    const factorScores = entity.factors.map((f) => {
      switch (f.evaluation?.toLowerCase()) {
        case "low":
          return 0;
        case "medium":
          return 0.5;
        case "high":
          return 1;
        default:
          return 0;
      }
    });

    const avgScore =
      factorScores.reduce((a, b) => a + b, 0) / factorScores.length;
    const score = Math.round(avgScore * 100);
    
    // Use the new helper function for consistency
    const scoreColor = getScoreColor(score);

    return {
      data: {
        labels: ["Score", "Remaining"],
        datasets: [
          {
            data: [score, 100 - score],
            backgroundColor: [scoreColor, "#f3f4f6"], // Use the variable
            borderWidth: 0,
            borderRadius: score > 0 ? 10 : 0,
          },
        ],
      },
      score,
    };
  };

  const gauge = selectedEntity ? getChartData(selectedEntity) : null;

  const getFactorChartData = (factor) => {
    return {
      labels: [
        factor.evaluation?.charAt(0)?.toUpperCase() +
          factor.evaluation?.slice(1) || "N/A",
      ],
      datasets: [
        {
          label: factor.factor,
          data: [convertToScore(factor.evaluation)],
          backgroundColor: [getScoreColor(convertToScore(factor.evaluation))],
          borderRadius: 8,
          borderSkipped: false,
        },
      ],
    };
  };

  const handleFilter = () => {
    let filtered = entities;

    if (searchTerm) {
      if (filterType === "score") {
        filtered = filtered.filter((item) => {
          const score = item.score ?? getChartData(item)?.score ?? 0;
          if (searchTerm.toLowerCase() === "low") return score < 40;
          if (searchTerm.toLowerCase() === "medium")
            return score >= 40 && score < 70;
          if (searchTerm.toLowerCase() === "high") return score >= 70;
          return score.toString().includes(searchTerm);
        });
      } else if (filterType) {
        filtered = filtered.filter((item) =>
          item[filterType]
            ? item[filterType]
                .toString()
                .toLowerCase()
                .includes(searchTerm.toLowerCase())
            : false
        );
      } else {
        filtered = filtered.filter((item) =>
          item.entity_name?.toLowerCase().includes(searchTerm.toLowerCase())
        );
      }
    }

    setFilteredEntities(filtered);
    setCurrentPage(1);
  };

  const indexOfLast = currentPage * itemsPerPage;
  const indexOfFirst = indexOfLast - itemsPerPage;
  const currentEntities = filteredEntities.slice(indexOfFirst, indexOfLast);
  const totalPages = Math.ceil(filteredEntities.length / itemsPerPage);
  const paginate = (pageNumber) => setCurrentPage(pageNumber);

  const handleEvaluate = async (entity) => {
    setSelectedEntity(entity);
    setIsModalOpen(true);
    setLoading(true);

    try {
      const response = await axios.post("http://127.0.0.1:5000", entity);
      const evaluatedData = { ...entity, ...response.data };

      const finalScore = getChartData(evaluatedData)?.score;

      if (finalScore !== undefined) {
        try {
          await axios.put("http://localhost:3000/UpdateScore", {
            entity_id: entity.entity_id,
            score: finalScore,
          });
        } catch (dbError) {
          console.error(
            `Failed to update score in DB for entity ${entity.entity_id}:`,
            dbError
          );
        }
      }

      setSelectedEntity(evaluatedData);
      setEntities((prev) =>
        prev.map((e) => (e.entity_id === entity.entity_id ? evaluatedData : e))
      );
    } catch (error) {
      console.error("Error calling LLM backend:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleEvaluateAll = async () => {
    setLoadingAll(true);
    try {
      const evalPromises = entities.map((entity) =>
        axios
          .post("http://127.0.0.1:5000", entity)
          .then((res) => ({ ...entity, ...res.data }))
      );

      const results = await Promise.all(evalPromises);

      const updatePromises = results.map((evaluatedEntity) => {
        const score = getChartData(evaluatedEntity)?.score;
        if (score !== undefined) {
          return axios.put("http://localhost:3000/UpdateScore", {
            entity_id: evaluatedEntity.entity_id,
            score: score,
          });
        }
        return Promise.resolve();
      });

      try {
        await Promise.all(updatePromises);
      } catch (dbError) {
        console.error(
          "An error occurred during bulk score update in DB:",
          dbError
        );
      }

      setEntities(results);
      setFilteredEntities(results);
    } catch (error) {
      console.error("Error evaluating all entities:", error);
    } finally {
      setLoadingAll(false);
    }
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setSelectedEntity(null);
  };

  return (
    <div className="page-container">
      {/* Header Section */}
      <header className="dashboard-header">
        <div className="header-content">
          <div className="title-section">
            <h1 className="title">Entity Risk Dashboard</h1>
            <p className="subtitle">
              Monitor and evaluate entity risk profiles
            </p>
          </div>
          <div className="stats-container">
            <div className="stat-card">
              <div className="stat-icon">🏢</div>
              <div className="stat-info">
                <span className="stat-value">{stats.total}</span>
                <span className="stat-label">Total Entities</span>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon">📊</div>
              <div className="stat-info">
                <span className="stat-value">{stats.evaluated}</span>
                <span className="stat-label">Evaluated</span>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon">⭐</div>
              <div className="stat-info">
                <span className="stat-value">{stats.averageScore}</span>
                <span className="stat-label">Avg Score</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Controls Section */}
      <section className="controls-section">
        <div className="controls-container">
          <div className="search-filter-group">
            <div className="search-wrapper">
              <span className="search-icon">🔍</span>
              <input
                type="text"
                placeholder={
                  filterType
                    ? `Search by ${filterType.replace("_", " ")}`
                    : "Search by name"
                }
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="search-input"
              />
            </div>
            <select
              className="filter-select"
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
            >
              <option value="">All Filters</option>
              <option value="sector">Sector</option>
              <option value="country">Country</option>
              <option value="ownership_type">Ownership</option>
              <option value="entity_name">Entity Name</option>
              <option value="name">Name</option>
              <option value="score">Score</option>
            </select>
          </div>

          <button
            className="eval-all-button"
            onClick={handleEvaluateAll}
            disabled={loadingAll}
          >
            <span className="button-icon">⚡</span>
            {loadingAll ? "Evaluating All..." : "Evaluate All Entities"}
          </button>
        </div>
      </section>

      {/* Table Section */}
      <section className="table-section">
        <div className="table-container">
          <div className="table-header-section">
            <h3 className="table-title">Entity List</h3>
            <span className="table-count">
              {filteredEntities.length} entities found
            </span>
          </div>

          <div className="table-wrapper">
            <table className="table">
              <thead className="table-header">
                <tr>
                  <th>Entity ID</th>
                  <th>Name</th>
                  <th>Sector</th>
                  <th>Country</th>
                  <th>Ownership</th>
                  <th>Score</th>
                  <th>Action</th>
                </tr>
              </thead>
              {/* 3. MODIFIED TABLE BODY */}
              <tbody>
                {currentEntities.map((item, index) => {
                  // Calculate the score to be used for this row
                  const displayScore = item.score ?? getChartData(item)?.score;
                  
                  return (
                    <tr
                      key={item.entity_id}
                      className="table-row"
                      style={{ animationDelay: `${index * 0.1}s` }}
                    >
                      <td>
                        <span className="entity-id">#{item.entity_id}</span>
                      </td>
                      <td>
                        <div className="entity-name">
                          <span className="name-text">{item.entity_name}</span>
                        </div>
                      </td>
                      <td>
                        <span className="sector-tag">{item.sector}</span>
                      </td>
                      <td>
                        <span className="country-flag">🌍</span>
                        {item.country}
                      </td>
                      <td>
                        <span
                          className={`ownership-badge ${item.ownership_type?.toLowerCase()}`}
                        >
                          {item.ownership_type}
                        </span>
                      </td>
                      <td>
                        <div className="score-display">
                          <div className="score-bar">
                            <div
                              className="score-fill"
                              style={{
                                // Use the calculated displayScore for the width
                                width: `${displayScore ?? 0}%`,
                                // Use the new helper function for the color
                                backgroundColor: getScoreColor(displayScore),
                              }}
                            ></div>
                          </div>
                          <span className="score-value">
                            {/* Use the calculated displayScore for the text */}
                            {displayScore !== undefined && displayScore !== null
                              ? displayScore
                              : "-"}
                          </span>
                        </div>
                      </td>
                      <td>
                        <button
                          onClick={() => handleEvaluate(item)}
                          className="eval-button"
                          disabled={
                            loading &&
                            selectedEntity?.entity_id === item.entity_id
                          }
                        >
                          {loading &&
                          selectedEntity?.entity_id === item.entity_id ? (
                            <div className="button-spinner"></div>
                          ) : (
                            <span>Evaluate</span>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="pagination-section">
              <div className="pagination-info">
                Showing {indexOfFirst + 1}-
                {Math.min(indexOfLast, filteredEntities.length)} of{" "}
                {filteredEntities.length}
              </div>
              <div className="pagination">
                <button
                  onClick={() => paginate(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1}
                  className="pagination-arrow"
                >
                  ←
                </button>
                {[...Array(Math.min(5, totalPages))].map((_, index) => {
                  const pageNum =
                    currentPage <= 3
                      ? index + 1
                      : Math.max(1, currentPage - 2) + index;
                  if (pageNum > totalPages) return null;

                  return (
                    <button
                      key={pageNum}
                      className={currentPage === pageNum ? "active-page" : ""}
                      onClick={() => paginate(pageNum)}
                    >
                      {pageNum}
                    </button>
                  );
                })}
                <button
                  onClick={() =>
                    paginate(Math.min(totalPages, currentPage + 1))
                  }
                  disabled={currentPage === totalPages}
                  className="pagination-arrow"
                >
                  →
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Modal */}
      {isModalOpen && selectedEntity && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <button onClick={closeModal} className="close-button">
              ✕
            </button>

            <div className="modal-header">
              <h2 className="modal-title">{selectedEntity.entity_name}</h2>
              <p className="modal-subtitle">Risk Evaluation Results</p>
            </div>

            {loading ? (
              <div className="loading-state">
                <div className="loading-spinner"></div>
                <p>Analyzing entity risk profile...</p>
              </div>
            ) : (
              <>
                {/* Score Gauge */}
                {gauge && (
                  <div className="score-section">
                    <div className="gauge-container">
                      <div className="gauge-wrapper">
                        <Doughnut
                          data={gauge.data}
                          options={{
                            rotation: -90,
                            circumference: 180,
                            cutout: "75%",
                            plugins: {
                              legend: { display: false },
                              tooltip: { enabled: false },
                            },
                            maintainAspectRatio: false,
                          }}
                        />
                        <div className="gauge-center">
                          <span className="gauge-score">{gauge.score}</span>
                          <span className="gauge-label">/100</span>
                        </div>
                      </div>
                    </div>
                    <div className="score-indicators">
                      <div className="score-indicator low">
                        <span>Low Risk</span>
                        <div className="indicator-bar"></div>
                      </div>
                      <div className="score-indicator medium">
                        <span>Medium Risk</span>
                        <div className="indicator-bar"></div>
                      </div>
                      <div className="score-indicator high">
                        <span>High Risk</span>
                        <div className="indicator-bar"></div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Factors Grid */}
                <div className="factors-section">
                  <h3 className="factors-title">Risk Factors</h3>
                  <div className="factors-grid">
                    {selectedEntity.factors &&
                      selectedEntity.factors.map((factor, index) => (
                        <div key={index} className="factor-card">
                          <div className="factor-header">
                            <h4 className="factor-name">
                              {factor.factor.replace(/\s*\(.*?\)\s*/g, "")}
                            </h4>
                            <span
                              className={`factor-badge ${factor.evaluation?.toLowerCase()}`}
                            >
                              {factor.evaluation}
                            </span>
                          </div>
                          <div className="factor-chart">
                            <Bar
                              data={getFactorChartData(factor)}
                              options={{
                                responsive: true,
                                maintainAspectRatio: false,
                                plugins: {
                                  legend: { display: false },
                                  tooltip: { enabled: true },
                                },
                                scales: {
                                  x: {
                                    display: false,
                                    title: { display: false },
                                  },
                                  y: {
                                    min: 0,
                                    max: 100,
                                    ticks: { display: false },
                                    grid: { display: false },
                                  },
                                },
                                indexAxis: "y",
                              }}
                              height={60}
                            />
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export { FrontPage };