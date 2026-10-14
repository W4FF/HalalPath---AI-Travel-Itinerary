import React, { useState } from 'react';
import './BudgetAnalysis.css';
import { ArrowLeft, Plus, MoreVertical, Wallet, Info, Sparkles, Check, ChevronRight, X } from 'lucide-react';
import { INITIAL_EXPENSES } from '../data';
import { Expense } from '../types';

interface BudgetAnalysisProps {
  onBack: () => void;
  onOpenAlternatives: () => void;
}

export default function BudgetAnalysis({ onBack, onOpenAlternatives }: BudgetAnalysisProps) {
  const [expenses, setExpenses] = useState<Expense[]>(INITIAL_EXPENSES);
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [expenseTitle, setExpenseTitle] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseCategory, setExpenseCategory] = useState<'Dining' | 'Transport' | 'Sightseeing' | 'Stay'>('Dining');

  const totalSpent = expenses.reduce((sum, item) => sum + item.amount, 280000); // offset initial static spent

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!expenseTitle || !expenseAmount) return;

    const newExpense: Expense = {
      id: 'exp-' + Date.now(),
      title: expenseTitle,
      category: expenseCategory,
      amount: parseInt(expenseAmount),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setExpenses([newExpense, ...expenses]);
    setExpenseTitle('');
    setExpenseAmount('');
    setShowAddExpense(false);
  };

  return (
    <div className="budget-analysis">
      {/* Top AppBar */}
      <header className="budget-analysis__header">
        <button
          onClick={onBack}
          className="budget-analysis__back-button"
        >
          <ArrowLeft className="budget-analysis__icon" />
        </button>
        <h1 className="budget-analysis__title">
          Budget Analysis
        </h1>
        <button className="budget-analysis__menu-button">
          <MoreVertical className="budget-analysis__icon" />
        </button>
      </header>

      {/* Main Container */}
      <div className="budget-analysis__content">
        {/* Total Trip Budget Card */}
        <section className="budget-analysis__total-card">
          {/* Decorative flourish */}
          <div className="budget-analysis__flourish"></div>

          <div className="budget-analysis__total-heading">
            <div>
              <p className="budget-analysis__total-label">
                Total Trip Budget
              </p>
              <h2 className="budget-analysis__total-amount">¥450,000</h2>
            </div>
            <div className="budget-analysis__wallet-badge">
              <Wallet className="budget-analysis__wallet-icon" />
            </div>
          </div>

          <div className="budget-analysis__spent">
            <div className="budget-analysis__spent-summary">
              <span className="budget-analysis__spent-label">¥{totalSpent.toLocaleString()} spent</span>
              <span className="budget-analysis__spent-percent">63%</span>
            </div>
            <div className="budget-analysis__progress-track">
              <div
                className="budget-analysis__progress-value"
                style={{ width: '63%' }}
              ></div>
            </div>
          </div>

          <div className="budget-analysis__averages">
            <div className="budget-analysis__average-item">
              <span className="budget-analysis__average-dot"></span>
              <span>Daily Avg: ¥14,270</span>
            </div>
            <div className="budget-analysis__average-item">
              <span className="budget-analysis__remaining-dot"></span>
              <span>Remaining: ¥164,600</span>
            </div>
          </div>
        </section>

        {/* Weekly Overview bar chart */}
        <section className="budget-analysis__section">
          <div className="budget-analysis__section-heading">
            <h3 className="budget-analysis__section-title">Weekly Overview</h3>
            <span className="budget-analysis__period">Last 7 Days</span>
          </div>

          <div className="budget-analysis__chart">
            <div className="budget-analysis__bars">
              {/* Mon */}
              <div className="budget-analysis__bar-column">
                <div className="budget-analysis__bar budget-analysis__bar--monday"></div>
                <span className="budget-analysis__day">Mon</span>
              </div>
              {/* Tue */}
              <div className="budget-analysis__bar-column">
                <div className="budget-analysis__bar budget-analysis__bar--tuesday"></div>
                <span className="budget-analysis__day">Tue</span>
              </div>
              {/* Wed */}
              <div className="budget-analysis__bar-column">
                <div className="budget-analysis__bar budget-analysis__bar--wednesday"></div>
                <span className="budget-analysis__day">Wed</span>
              </div>
              {/* Thu (Warning!) */}
              <div className="budget-analysis__bar-column budget-analysis__warning-column">
                <div className="budget-analysis__warning-bar budget-analysis__warning-bar--thursday">
                  <div className="budget-analysis__tooltip">
                    ¥18k+ Spent
                  </div>
                </div>
                <span className="budget-analysis__warning-day">Thu</span>
              </div>
              {/* Fri */}
              <div className="budget-analysis__bar-column">
                <div className="budget-analysis__bar budget-analysis__bar--friday"></div>
                <span className="budget-analysis__day">Fri</span>
              </div>
              {/* Sat (Warning!) */}
              <div className="budget-analysis__bar-column budget-analysis__warning-column">
                <div className="budget-analysis__warning-bar budget-analysis__warning-bar--saturday">
                  <div className="budget-analysis__tooltip">
                    ¥19.5k Spent
                  </div>
                </div>
                <span className="budget-analysis__warning-day">Sat</span>
              </div>
              {/* Sun */}
              <div className="budget-analysis__bar-column">
                <div className="budget-analysis__bar budget-analysis__bar--sunday"></div>
                <span className="budget-analysis__day budget-analysis__day--sunday">Sun</span>
              </div>
            </div>

            <div className="budget-analysis__insight-note">
              <Info className="budget-analysis__info-icon" />
              <p>You exceeded your daily limit (¥15k) twice this week.</p>
            </div>
          </div>
        </section>

        {/* AI Budget Insight box */}
        <section>
          <div className="budget-analysis__ai-card">
            <div className="budget-analysis__ai-layout">
              <div className="budget-analysis__ai-icon-badge">
                <Sparkles className="budget-analysis__sparkles" />
              </div>
              <div className="budget-analysis__ai-copy">
                <h4 className="budget-analysis__ai-title">
                  AI Budget Insight
                </h4>
                <p className="budget-analysis__ai-description">
                  Your dining expenses in Kyoto are <span className="budget-analysis__ai-emphasis">22% higher</span> than estimated. You might run out of food budget 3 days early.
                </p>
                <button
                  onClick={onOpenAlternatives}
                  className="budget-analysis__alternatives-button"
                >
                  See Cheaper Alternatives <ChevronRight className="budget-analysis__chevron" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Today's spending list breakdown */}
        <section className="budget-analysis__section">
          <div className="budget-analysis__section-heading">
            <h3 className="budget-analysis__section-title">Today's Spending</h3>
            <button
              onClick={() => setShowAddExpense(true)}
              className="budget-analysis__add-button"
            >
              <Plus className="budget-analysis__add-icon" /> Add Expense
            </button>
          </div>

          <div className="budget-analysis__expenses">
            {expenses.map((item) => (
              <div
                key={item.id}
                className="budget-analysis__expense"
              >
                <div
                  className={`budget-analysis__expense-icon ${
                    item.category === 'Dining'
                      ? 'budget-analysis__expense-icon--dining'
                      : item.category === 'Transport'
                      ? 'budget-analysis__expense-icon--transport'
                      : 'budget-analysis__expense-icon--other'
                  }`}
                >
                  {item.category === 'Dining' ? '🍔' : item.category === 'Transport' ? '🚇' : '🎫'}
                </div>
                <div className="budget-analysis__expense-details">
                  <div className="budget-analysis__expense-heading">
                    <span className="budget-analysis__expense-name">{item.title}</span>
                    <span className="budget-analysis__expense-amount">
                      ¥{item.amount.toLocaleString()}
                    </span>
                  </div>
                  <span className="budget-analysis__expense-meta">
                    {item.category} • {item.time}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Category total bentos */}
          <div className="budget-analysis__totals">
            <div className="budget-analysis__total-tile">
              <span className="budget-analysis__tile-icon">🍔</span>
              <div>
                <p className="budget-analysis__tile-label">Food Total</p>
                <p className="budget-analysis__tile-value">¥22,400</p>
              </div>
            </div>
            <div className="budget-analysis__total-tile">
              <span className="budget-analysis__tile-icon">🏨</span>
              <div>
                <p className="budget-analysis__tile-label">Stay Total</p>
                <p className="budget-analysis__tile-value budget-analysis__tile-value--stay">¥145,000</p>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Add expense modal form overlay */}
      {showAddExpense && (
        <div className="budget-analysis__modal-overlay">
          <form
            onSubmit={handleAddExpense}
            className="budget-analysis__form"
          >
            <div className="budget-analysis__form-heading">
              <h3 className="budget-analysis__form-title">Log New Expense</h3>
              <button
                type="button"
                onClick={() => setShowAddExpense(false)}
                className="budget-analysis__close-button"
              >
                <X className="budget-analysis__form-icon" />
              </button>
            </div>

            <div className="budget-analysis__form-fields">
              <div>
                <label className="budget-analysis__field-label">
                  Description / Title
                </label>
                <input
                  type="text"
                  placeholder="e.g. Halal Takoyaki"
                  value={expenseTitle}
                  onChange={(e) => setExpenseTitle(e.target.value)}
                  className="budget-analysis__input"
                  required
                />
              </div>

              <div className="budget-analysis__field-grid">
                <div>
                  <label className="budget-analysis__field-label">
                    Amount (¥)
                  </label>
                  <input
                    type="number"
                    placeholder="2500"
                    value={expenseAmount}
                    onChange={(e) => setExpenseAmount(e.target.value)}
                    className="budget-analysis__input"
                    required
                  />
                </div>
                <div>
                  <label className="budget-analysis__field-label">
                    Category
                  </label>
                  <select
                    value={expenseCategory}
                    onChange={(e: any) => setExpenseCategory(e.target.value)}
                    className="budget-analysis__input"
                  >
                    <option value="Dining">Dining</option>
                    <option value="Transport">Transport</option>
                    <option value="Sightseeing">Sightseeing</option>
                    <option value="Stay">Stay</option>
                  </select>
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="budget-analysis__submit"
            >
              Add Transaction
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
