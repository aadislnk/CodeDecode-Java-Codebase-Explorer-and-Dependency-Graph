import { Component } from 'react'
import { ErrorBanner } from '../common/ErrorBanner.jsx'

export class GraphErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, message: '' }
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'Unable to render the dependency graph.',
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="cd-explorer-panel__body">
          <ErrorBanner message={this.state.message} />
        </div>
      )
    }
    return this.props.children
  }
}
